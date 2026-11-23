"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import * as admin from "@/server/admin/service";
import { requireAdmin } from "@/server/auth/guards";
import { AppError } from "@/server/lib/errors";
import { log } from "@/server/lib/logger";
import { rateLimit } from "@/server/lib/rate-limit";

/**
 * Admin server actions. Every action re-checks the administrator role on the
 * server (never trust the UI), validates input with zod and is audited inside
 * the service layer. Results are plain objects: { ok: true, data? } | { ok: false, error }.
 */
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: (actor: Awaited<ReturnType<typeof requireAdmin>>) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const actor = await requireAdmin();
    rateLimit(`admin:${actor.id}`, 120, 60_000);
    const data = await fn(actor);
    revalidatePath("/admin", "layout");
    return { ok: true, data };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: err.issues.map((i) => i.message).join(" ") };
    log.error("admin_action_failed", { error: err });
    return { ok: false, error: "Something went wrong. Check the server logs." };
  }
}

const uuid = z.uuid();
const usd = z.number().min(0).max(1_000_000); // dollars in the UI → µ$ here
const toMicros = (d: number) => Math.round(d * 1_000_000);

// Users
export const assignSubscription = async (userId: string) => run((a) => admin.assignSubscription(a, uuid.parse(userId)));
export const revokeSubscription = async (userId: string) => run((a) => admin.revokeSubscription(a, uuid.parse(userId)));
export const suspendUser = async (userId: string) => run((a) => admin.setUserStatus(a, uuid.parse(userId), "suspended"));
export const reactivateUser = async (userId: string) => run((a) => admin.setUserStatus(a, uuid.parse(userId), "active"));
export const setUserRole = async (userId: string, role: "user" | "admin") =>
  run((a) => admin.setUserRole(a, uuid.parse(userId), z.enum(["user", "admin"]).parse(role)));
/** allowanceUsd: weekly credit in dollars, or null to use the plan default. */
export const setAllowanceOverride = async (userId: string, allowanceUsd: number | null) =>
  run((a) => admin.setAllowanceOverride(a, uuid.parse(userId), allowanceUsd === null ? null : toMicros(usd.parse(allowanceUsd))));
export const resetUserWeek = async (userId: string) => run((a) => admin.resetUserWeek(a, uuid.parse(userId)));

// Providers
const connectSchema = z.object({
  label: z.string().trim().min(1).max(60),
  apiKey: z.string().trim().min(10, "Paste the full API key.").max(400),
  credentialType: z.enum(["plan_key", "api_key"]),
  baseUrl: z.string().trim().url().optional().or(z.literal("")),
  budgetUsd: usd,
  reserveUsd: usd,
  budgetPeriod: z.enum(["weekly", "monthly"]),
  maxActiveSubscriptions: z.number().int().min(0).max(10_000),
});
export const connectMistral = async (input: z.input<typeof connectSchema>) =>
  run(async (a) => {
    const v = connectSchema.parse(input);
    return admin.connectMistral(a, {
      label: v.label,
      apiKey: v.apiKey,
      credentialType: v.credentialType,
      baseUrl: v.baseUrl || undefined,
      budget: toMicros(v.budgetUsd),
      reserve: toMicros(v.reserveUsd),
      budgetPeriod: v.budgetPeriod,
      maxActiveSubscriptions: v.maxActiveSubscriptions,
    });
  });
export const testProvider = async (accountId: string) => run((a) => admin.testProviderAccount(a, uuid.parse(accountId)));
export const replaceProviderKey = async (accountId: string, apiKey: string, credentialType: "plan_key" | "api_key") =>
  run((a) => admin.replaceProviderKey(a, uuid.parse(accountId), z.string().trim().min(10).max(400).parse(apiKey), z.enum(["plan_key", "api_key"]).parse(credentialType)));
const providerPatch = z.object({
  label: z.string().trim().min(1).max(60).optional(),
  enabled: z.boolean().optional(),
  budgetUsd: usd.optional(),
  reserveUsd: usd.optional(),
  budgetPeriod: z.enum(["weekly", "monthly"]).optional(),
  maxActiveSubscriptions: z.number().int().min(0).max(10_000).optional(),
  allowSubscribers: z.boolean().optional(),
  confirmCommercialUse: z.boolean().optional(),
});
export const updateProvider = async (accountId: string, patch: z.input<typeof providerPatch>) =>
  run((a) => {
    const v = providerPatch.parse(patch);
    const { budgetUsd, reserveUsd, ...rest } = v;
    return admin.updateProviderAccount(a, uuid.parse(accountId), {
      ...rest,
      ...(budgetUsd !== undefined ? { budget: toMicros(budgetUsd) } : {}),
      ...(reserveUsd !== undefined ? { reserve: toMicros(reserveUsd) } : {}),
    });
  });
/** periodStartIso: when the provider's current budget window started; usedUsd: amount already used in it (optional). */
export const setProviderPeriod = async (accountId: string, periodStartIso: string, usedUsd?: number) =>
  run((a) => admin.setProviderPeriod(a, uuid.parse(accountId), new Date(z.iso.datetime().parse(periodStartIso)), usedUsd === undefined ? undefined : toMicros(usd.parse(usedUsd))));
export const disconnectProvider = async (accountId: string) => run((a) => admin.disconnectProvider(a, uuid.parse(accountId)));

// Models
const modelPatch = z.object({
  enabled: z.boolean().optional(),
  displayName: z.string().trim().min(1).max(60).optional(),
  description: z.string().trim().max(300).optional(),
  providerModelId: z.string().trim().min(1).max(120).optional(),
  inputPriceUsd: usd.optional(), // per 1M tokens
  cachedInputPriceUsd: usd.optional(),
  outputPriceUsd: usd.optional(),
  maxOutputTokens: z.number().int().min(256).max(131_072).optional(),
  reasoningOff: z.string().trim().max(20).nullable().optional(),
  reasoningOn: z.string().trim().max(20).nullable().optional(),
  sortOrder: z.number().int().optional(),
});
export const updateModel = async (modelId: string, patch: z.input<typeof modelPatch>) =>
  run(async (a) => {
    const v = modelPatch.parse(patch);
    const { inputPriceUsd, cachedInputPriceUsd, outputPriceUsd, reasoningOff, reasoningOn, ...rest } = v;
    const current = (await admin.listModelsWithStats()).find((m) => m.id === modelId);
    if (!current) throw new AppError("not_found", "Model not found.");
    return admin.updateModel(a, uuid.parse(modelId), {
      ...rest,
      ...(inputPriceUsd !== undefined ? { inputPrice: toMicros(inputPriceUsd) } : {}),
      ...(cachedInputPriceUsd !== undefined ? { cachedInputPrice: toMicros(cachedInputPriceUsd) } : {}),
      ...(outputPriceUsd !== undefined ? { outputPrice: toMicros(outputPriceUsd) } : {}),
      ...(reasoningOff !== undefined || reasoningOn !== undefined
        ? { reasoning: { off: reasoningOff === undefined ? current.reasoning.off : reasoningOff || null, on: reasoningOn === undefined ? current.reasoning.on : reasoningOn || null } }
        : {}),
    });
  });

// Settings
export const setProviderMode = async (mode: "demo" | "live") => run((a) => admin.setProviderMode(a, z.enum(["demo", "live"]).parse(mode)));
export const updatePlanSettings = async (patch: { weeklyAllowanceUsd?: number; signupsEnabled?: boolean; allowOvercommit?: boolean }) =>
  run((a) =>
    admin.updatePlanSettings(a, {
      weeklyAllowance: patch.weeklyAllowanceUsd === undefined ? undefined : toMicros(usd.parse(patch.weeklyAllowanceUsd)),
      signupsEnabled: patch.signupsEnabled === undefined ? undefined : z.boolean().parse(patch.signupsEnabled),
      allowOvercommit: patch.allowOvercommit === undefined ? undefined : z.boolean().parse(patch.allowOvercommit),
    }),
  );
/** Sends a tiny request through the real path; costs a fraction of a cent in live mode (charged to you). */
export const testModel = async (modelId: string) => run((a) => admin.testModel(a, uuid.parse(modelId)));
