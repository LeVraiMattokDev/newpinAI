import "server-only";
import { log } from "@/server/lib/logger";
import { readSseData } from "./sse";
import { ProviderError, type ChatProvider, type ProviderModelInfo, type StreamEvent, type StreamRequest } from "./types";

type ContentChunk =
  | { type: "text"; text: string }
  | { type: "thinking"; thinking: Array<{ type: string; text?: string }> }
  | { type: string; [k: string]: unknown };

type CompletionChunk = {
  choices?: Array<{ delta?: { content?: string | ContentChunk[] | null }; finish_reason?: string | null }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

/** Remembered per base URL: whether the API rejected `stream_options` (docs are ambiguous). */
const streamOptionsUnsupported = new Set<string>();

const TIMEOUT_MS = 60_000; // time to first byte

function mapHttpError(status: number, body: string, retryAfterHeader: string | null): ProviderError {
  const retryAfter = retryAfterHeader ? Number(retryAfterHeader) || undefined : undefined;
  let message = body.slice(0, 300);
  try {
    const parsed = JSON.parse(body) as { message?: unknown; detail?: unknown };
    message = typeof parsed.message === "string" ? parsed.message : typeof parsed.detail === "string" ? parsed.detail : message;
  } catch {}
  if (status === 401 || status === 403) return new ProviderError("auth", `Mistral rejected the credentials (${status}).`, status);
  if (status === 404) return new ProviderError("model_not_found", `Model not found at Mistral: ${message}`, status);
  if (status === 429) {
    const budget = /limit|budget|quota|exceeded/i.test(message) && /month|plan|budget|credit/i.test(message);
    return new ProviderError(budget ? "budget_exhausted" : "rate_limited", `Mistral: ${message}`, status, retryAfter);
  }
  if (status === 400 || status === 422) return new ProviderError("bad_request", `Mistral rejected the request: ${message}`, status);
  return new ProviderError("unavailable", `Mistral returned ${status}.`, status, retryAfter);
}

export class MistralProvider implements ChatProvider {
  readonly kind = "mistral" as const;
  constructor(
    private readonly apiKey: string,
    private readonly baseUrl = "https://api.mistral.ai",
  ) {}

  private async post(path: string, body: unknown, signal: AbortSignal): Promise<Response> {
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    try {
      return await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify(body),
        signal: AbortSignal.any([signal, timeout]),
      });
    } catch (err) {
      if (signal.aborted) throw err;
      throw new ProviderError("unavailable", `Could not reach Mistral: ${(err as Error).message}`);
    }
  }

  async *stream(req: StreamRequest): AsyncGenerator<StreamEvent> {
    const body: Record<string, unknown> = {
      model: req.providerModelId,
      messages: req.messages,
      stream: true,
      max_tokens: req.maxTokens,
    };
    if (req.temperature !== undefined) body.temperature = req.temperature;
    if (req.reasoningEffort) body.reasoning_effort = req.reasoningEffort;
    const wantsStreamOptions = !streamOptionsUnsupported.has(this.baseUrl);
    if (wantsStreamOptions) body.stream_options = { include_usage: true };

    let res = await this.post("/v1/chat/completions", body, req.signal);
    if (!res.ok && wantsStreamOptions && (res.status === 400 || res.status === 422)) {
      const text = await res.text();
      if (/stream_options/i.test(text)) {
        streamOptionsUnsupported.add(this.baseUrl);
        log.info("mistral_stream_options_unsupported");
        delete body.stream_options;
        res = await this.post("/v1/chat/completions", body, req.signal);
      } else {
        throw mapHttpError(res.status, text, res.headers.get("retry-after"));
      }
    }
    if (!res.ok || !res.body) {
      throw mapHttpError(res.status, await res.text().catch(() => ""), res.headers.get("retry-after"));
    }

    let finishReason: string | null = null;
    for await (const data of readSseData(res.body, req.signal)) {
      if (data === "[DONE]") break;
      let chunk: CompletionChunk;
      try {
        chunk = JSON.parse(data) as CompletionChunk;
      } catch {
        continue;
      }
      for (const choice of chunk.choices ?? []) {
        const content = choice.delta?.content;
        if (typeof content === "string") {
          if (content) yield { type: "text", text: content };
        } else if (Array.isArray(content)) {
          for (const part of content) {
            if (part.type === "text" && typeof (part as { text?: unknown }).text === "string") {
              const text = (part as { text: string }).text;
              if (text) yield { type: "text", text };
            } else if (part.type === "thinking" && Array.isArray((part as { thinking?: unknown }).thinking)) {
              for (const t of (part as { thinking: Array<{ text?: string }> }).thinking) {
                if (t.text) yield { type: "reasoning", text: t.text };
              }
            }
          }
        }
        if (choice.finish_reason) finishReason = choice.finish_reason;
      }
      if (chunk.usage && typeof chunk.usage.prompt_tokens === "number") {
        yield { type: "usage", inputTokens: chunk.usage.prompt_tokens, outputTokens: chunk.usage.completion_tokens ?? 0 };
      }
    }
    yield { type: "done", finishReason };
  }

  /** GET /v1/models — free, used for "Test connection" and the model list. */
  async listModels(): Promise<ProviderModelInfo[]> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/v1/models`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new ProviderError("unavailable", `Could not reach Mistral: ${(err as Error).message}`);
    }
    if (!res.ok) throw mapHttpError(res.status, await res.text().catch(() => ""), res.headers.get("retry-after"));
    const json = (await res.json()) as unknown;
    const list = Array.isArray(json) ? json : ((json as { data?: unknown[] }).data ?? []);
    return (list as Array<Record<string, unknown>>)
      .filter((m) => typeof m.id === "string")
      .map((m) => ({
        id: m.id as string,
        name: typeof m.name === "string" ? m.name : undefined,
        contextLength: typeof m.max_context_length === "number" ? m.max_context_length : undefined,
        aliases: Array.isArray(m.aliases) ? (m.aliases as string[]) : undefined,
      }));
  }
}
