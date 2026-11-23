import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Money is stored as integer micro-dollars (1 USD = 1_000_000 µ$).
 * Never use floats for credits.
 */
const micros = (name: string) => bigint(name, { mode: "number" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const userRole = pgEnum("user_role", ["user", "admin"]);
export const userStatus = pgEnum("user_status", ["active", "suspended"]);
export const subscriptionStatus = pgEnum("subscription_status", ["active", "canceled"]);
export const subscriptionSource = pgEnum("subscription_source", ["manual", "stripe"]);
export const messageRole = pgEnum("message_role", ["user", "assistant"]);
export const messageStatus = pgEnum("message_status", ["complete", "streaming", "stopped", "error"]);
export const usageStatus = pgEnum("usage_status", ["reserved", "settled", "released"]);
export const costSource = pgEnum("cost_source", ["provider_usage", "estimated", "demo"]);
export const providerKind = pgEnum("provider_kind", ["mistral"]);
/** plan_key: personal subscription key (owner-only). api_key: commercial API key (may serve all subscribers). */
export const credentialType = pgEnum("credential_type", ["plan_key", "api_key"]);
export const budgetPeriod = pgEnum("budget_period", ["weekly", "monthly"]);

// ─── Identity ───────────────────────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").notNull().default("user"),
    status: userStatus("status").notNull().default("active"),
    /** Per-user weekly allowance override (µ$). Null = plan default. */
    weeklyAllowanceOverride: micros("weekly_allowance_override"),
    preferences: jsonb("preferences").$type<UserPreferences>().notNull().default({}),
    lastActiveAt: timestamp("last_active_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("users_email_unique").on(sql`lower(${t.email})`)],
);

export type UserPreferences = {
  defaultModel?: string;
  sendOnEnter?: boolean;
  reasoningDefault?: boolean;
};

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the session token. The raw token only lives in the cookie. */
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: text("id").primaryKey(), // SHA-256 of token
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

// ─── Plans & credits ────────────────────────────────────────────────────────

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    plan: text("plan").notNull().default("pinai_monthly"),
    status: subscriptionStatus("status").notNull().default("active"),
    source: subscriptionSource("source").notNull().default("manual"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    /** End of the current paid month. Manual grants are open-ended (null). */
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "set null" }),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // At most one active subscription per user.
    uniqueIndex("subscriptions_one_active_per_user").on(t.userId).where(sql`${t.status} = 'active'`),
  ],
);

/**
 * One row per user: the current weekly credit window.
 * Rolled forward lazily (and atomically) when the window has elapsed.
 */
export const creditWallets = pgTable(
  "credit_wallets",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    allowance: micros("allowance").notNull(),
    used: micros("used").notNull().default(0),
    reserved: micros("reserved").notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("wallet_used_nonneg", sql`${t.used} >= 0`),
    check("wallet_reserved_nonneg", sql`${t.reserved} >= 0`),
  ],
);

// ─── Providers & models ─────────────────────────────────────────────────────

export const providerAccounts = pgTable(
  "provider_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: providerKind("kind").notNull(),
    label: text("label").notNull(),
    credentialType: credentialType("credential_type").notNull().default("plan_key"),
    /** AES-256-GCM ciphertext (iv.tag.data, base64). Never sent to the browser. */
    encryptedSecret: text("encrypted_secret").notNull(),
    secretHint: text("secret_hint").notNull(),
    baseUrl: text("base_url").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    /** When false, only administrators' requests may use this account (required for personal plan keys). */
    allowSubscribers: boolean("allow_subscribers").notNull().default(false),
    budgetPeriod: budgetPeriod("budget_period").notNull().default("weekly"),
    budget: micros("budget").notNull(),
    /** Part of the budget kept back from subscriber traffic (tests, incidents, development). */
    reserve: micros("reserve").notNull(),
    maxActiveSubscriptions: integer("max_active_subscriptions").notNull().default(10),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    periodUsed: micros("period_used").notNull().default(0),
    periodReserved: micros("period_reserved").notNull().default(0),
    status: text("status").$type<"unknown" | "ok" | "error">().notNull().default("unknown"),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    lastError: text("last_error"),
    availableModels: jsonb("available_models").$type<string[]>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("provider_used_nonneg", sql`${t.periodUsed} >= 0`),
    check("provider_reserved_nonneg", sql`${t.periodReserved} >= 0`),
  ],
);

export type ReasoningConfig = {
  /** Value sent as `reasoning_effort` when the user turns thinking off (null = omit parameter). */
  off: string | null;
  /** Value sent when the user turns thinking on (null = model has no reasoning control). */
  on: string | null;
};

export const models = pgTable(
  "models",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Public, stable slug used by the app and API (e.g. "deepseek-v4.1-flash"). */
    slug: text("slug").notNull(),
    displayName: text("display_name").notNull(),
    vendor: text("vendor").notNull(),
    description: text("description").notNull().default(""),
    providerKind: providerKind("provider_kind").notNull(),
    /** Exact model identifier at the provider (e.g. "deepseek-v4-1-flash-1017"). */
    providerModelId: text("provider_model_id").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    contextWindow: integer("context_window").notNull(),
    maxOutputTokens: integer("max_output_tokens").notNull().default(8192),
    /** Prices in µ$ per 1M tokens. */
    inputPrice: micros("input_price").notNull(),
    cachedInputPrice: micros("cached_input_price").notNull(),
    outputPrice: micros("output_price").notNull(),
    reasoning: jsonb("reasoning").$type<ReasoningConfig>().notNull().default({ off: null, on: null }),
    supportsVision: boolean("supports_vision").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("models_slug_unique").on(t.slug)],
);

// ─── Conversations ──────────────────────────────────────────────────────────

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("New conversation"),
    titleSource: text("title_source").$type<"default" | "auto" | "user">().notNull().default("default"),
    modelSlug: text("model_slug").notNull(),
    pinned: boolean("pinned").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("conversations_user_updated_idx").on(t.userId, t.updatedAt)],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    /** Monotonic position inside the conversation. Edits/regenerations truncate after a position. */
    position: integer("position").notNull(),
    role: messageRole("role").notNull(),
    content: text("content").notNull().default(""),
    reasoning: text("reasoning"),
    modelSlug: text("model_slug"),
    status: messageStatus("status").notNull().default("complete"),
    errorCode: text("error_code"),
    /** True when produced by the demo provider. Never shown as a real model output. */
    isDemo: boolean("is_demo").notNull().default(false),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    cost: micros("cost"),
    durationMs: integer("duration_ms"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("messages_conversation_position").on(t.conversationId, t.position)],
);

// ─── Usage ledger ───────────────────────────────────────────────────────────

export const usageEvents = pgTable(
  "usage_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "set null" }),
    messageId: uuid("message_id").references(() => messages.id, { onDelete: "set null" }),
    providerAccountId: uuid("provider_account_id").references(() => providerAccounts.id, { onDelete: "set null" }),
    modelSlug: text("model_slug").notNull(),
    kind: text("kind").$type<"chat" | "title" | "admin_test">().notNull().default("chat"),
    status: usageStatus("status").notNull().default("reserved"),
    costSource: costSource("cost_source"),
    reservedAmount: micros("reserved_amount").notNull(),
    cost: micros("cost").notNull().default(0),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    /** Wallet window this event was charged to (used to avoid charging a rolled-over window). */
    walletPeriodStart: timestamp("wallet_period_start", { withTimezone: true }),
    providerPeriodStart: timestamp("provider_period_start", { withTimezone: true }),
    outcome: text("outcome").$type<"completed" | "stopped" | "failed">(),
    errorCode: text("error_code"),
    needsReconciliation: boolean("needs_reconciliation").notNull().default(false),
    /** Bumped while a generation is streaming; stale detection uses it instead of created_at. */
    heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }),
    createdAt: createdAt(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
  },
  (t) => [
    index("usage_user_created_idx").on(t.userId, t.createdAt),
    index("usage_status_idx").on(t.status, t.createdAt),
    index("usage_provider_idx").on(t.providerAccountId, t.createdAt),
  ],
);

// ─── Settings, audit, provider events ───────────────────────────────────────

export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

export const providerEvents = pgTable(
  "provider_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    providerAccountId: uuid("provider_account_id").references(() => providerAccounts.id, { onDelete: "cascade" }),
    level: text("level").$type<"info" | "error">().notNull(),
    code: text("code").notNull(),
    message: text("message").notNull(),
    httpStatus: integer("http_status"),
    modelSlug: text("model_slug"),
    createdAt: createdAt(),
  },
  (t) => [index("provider_events_created_idx").on(t.createdAt)],
);

export type User = typeof users.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Model = typeof models.$inferSelect;
export type ProviderAccount = typeof providerAccounts.$inferSelect;
export type UsageEvent = typeof usageEvents.$inferSelect;
