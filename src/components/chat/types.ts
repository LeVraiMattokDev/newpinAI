import type { ConversationSummary, MessageDTO } from "@/server/chat/queries";
import type { PublicModel, Access } from "@/server/chat/models";

export type { ConversationSummary, MessageDTO, PublicModel, Access };

export type ChatUser = {
  name: string;
  email: string;
  role: "user" | "admin";
  preferences: { defaultModel?: string; sendOnEnter?: boolean; reasoningDefault?: boolean };
};

export type Catalog = { mode: "demo" | "live"; access: Access; models: PublicModel[] };

export type Wallet = { allowance: number; used: number; reserved: number; remaining: number; periodEnd: string };

/** A message as held in the browser: the server DTO plus transient streaming fields. */
export type Msg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning: string | null;
  modelSlug: string | null;
  status: "complete" | "streaming" | "stopped" | "error";
  errorCode: string | null;
  errorMessage?: string | null;
  errorDetails?: Record<string, unknown> | null;
  isDemo: boolean;
  inputTokens: number | null;
  outputTokens: number | null;
  cost: number | null;
  costEstimated?: boolean;
  durationMs: number | null;
  /** Client-measured time spent in the reasoning phase. */
  thinkingMs?: number | null;
  /** True until the server has confirmed the id (temporary client ids). */
  pending?: boolean;
};

export const fromDTO = (m: MessageDTO): Msg => ({
  id: m.id,
  role: m.role,
  content: m.content,
  reasoning: m.reasoning,
  modelSlug: m.modelSlug,
  status: m.status,
  errorCode: m.errorCode,
  isDemo: m.isDemo,
  inputTokens: m.inputTokens,
  outputTokens: m.outputTokens,
  cost: m.cost,
  durationMs: m.durationMs,
});

/** The imperative surface ChatView registers so global shortcuts can reach it. */
export type ChatBridge = {
  copyLast: () => void;
  focusComposer: () => void;
};
