import "server-only";

export type ProviderMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string };

export type StreamEvent =
  | { type: "reasoning"; text: string }
  | { type: "text"; text: string }
  | { type: "usage"; inputTokens: number; outputTokens: number }
  | { type: "done"; finishReason: string | null };

export type StreamRequest = {
  providerModelId: string;
  messages: ProviderMessage[];
  maxTokens: number;
  /** Value for the provider's reasoning-effort parameter; null = omit. */
  reasoningEffort: string | null;
  temperature?: number;
  signal: AbortSignal;
};

export type ProviderErrorCode =
  | "auth" // invalid/revoked credentials
  | "rate_limited" // provider-side 429 (rate or capacity)
  | "unavailable" // 5xx, network, timeout
  | "bad_request" // 400/422 — our request was rejected
  | "model_not_found"
  | "budget_exhausted"; // provider says the plan/budget is used up

export class ProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message: string,
    public readonly httpStatus?: number,
    public readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export interface ChatProvider {
  readonly kind: "mistral" | "demo";
  stream(req: StreamRequest): AsyncGenerator<StreamEvent>;
}

export type ProviderModelInfo = { id: string; name?: string; contextLength?: number; aliases?: string[] };
