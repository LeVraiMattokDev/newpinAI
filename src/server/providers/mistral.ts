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

const FIRST_BYTE_TIMEOUT_MS = 60_000; // until response headers arrive
const IDLE_TIMEOUT_MS = 120_000; // max silence between stream chunks (reasoning can pause)

function mapHttpError(status: number, body: string, retryAfterHeader: string | null): ProviderError {
  const retryAfter = retryAfterHeader ? Number(retryAfterHeader) || undefined : undefined;
  let message = "";
  try {
    const parsed = JSON.parse(body) as { message?: unknown; detail?: unknown };
    message = typeof parsed.message === "string" ? parsed.message : typeof parsed.detail === "string" ? parsed.detail : "";
  } catch {}
  // Never keep raw bodies of 4xx validation errors: they can echo the user's prompt.
  const safe = message.slice(0, 160);
  if (status === 401) return new ProviderError("auth", `Mistral rejected the credentials (401).`, status);
  if (status === 403) return new ProviderError("model_not_found", `Mistral refused access to this model (403).`, status);
  if (status === 404) return new ProviderError("model_not_found", `Model not found at Mistral (404).`, status);
  if (status === 429) {
    const budget = /limit|budget|quota|exceeded/i.test(safe) && /month|plan|budget|credit/i.test(safe);
    return new ProviderError(budget ? "budget_exhausted" : "rate_limited", `Mistral 429: ${safe || "rate limited"}`, status, retryAfter);
  }
  if (status === 400 || status === 422) return new ProviderError("bad_request", `Mistral rejected the request (${status}).`, status);
  return new ProviderError("unavailable", `Mistral returned ${status}.`, status, retryAfter);
}

/** True when a 400/422 validation error is specifically about the `stream_options` field. */
function rejectsStreamOptions(body: string): boolean {
  try {
    const parsed = JSON.parse(body) as { detail?: Array<{ loc?: unknown[] }>; param?: unknown; message?: unknown };
    if (Array.isArray(parsed.detail)) return parsed.detail.some((d) => Array.isArray(d.loc) && d.loc.includes("stream_options"));
    return parsed.param === "stream_options";
  } catch {
    return false;
  }
}

export class MistralProvider implements ChatProvider {
  readonly kind = "mistral" as const;
  constructor(
    private readonly apiKey: string,
    private readonly baseUrl = "https://api.mistral.ai",
  ) {}

  /** POST with a first-byte timeout that is cleared once headers arrive (the body may stream for minutes). */
  private async post(path: string, body: unknown, signal: AbortSignal): Promise<{ res: Response; abort: AbortController }> {
    const abort = new AbortController();
    const onAbort = () => abort.abort(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => abort.abort(new DOMException("First byte timeout", "TimeoutError")), FIRST_BYTE_TIMEOUT_MS);
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify(body),
        signal: abort.signal,
        redirect: "error",
      });
      return { res, abort };
    } catch (err) {
      if (signal.aborted) throw err;
      throw new ProviderError("unavailable", `Could not reach Mistral: ${(err as Error).name === "AbortError" ? "timed out" : (err as Error).message}`);
    } finally {
      clearTimeout(timer);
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

    let { res, abort } = await this.post("/v1/chat/completions", body, req.signal);
    if (!res.ok && wantsStreamOptions && (res.status === 400 || res.status === 422)) {
      const text = await res.text();
      if (rejectsStreamOptions(text)) {
        streamOptionsUnsupported.add(this.baseUrl);
        log.info("mistral_stream_options_unsupported");
        delete body.stream_options;
        ({ res, abort } = await this.post("/v1/chat/completions", body, req.signal));
      } else {
        throw mapHttpError(res.status, text, res.headers.get("retry-after"));
      }
    }
    if (!res.ok || !res.body) {
      throw mapHttpError(res.status, await res.text().catch(() => ""), res.headers.get("retry-after"));
    }

    // Idle watchdog: abort if the stream goes silent for too long.
    let idle = setTimeout(() => abort.abort(new DOMException("Stream idle timeout", "TimeoutError")), IDLE_TIMEOUT_MS);
    const touch = () => {
      clearTimeout(idle);
      idle = setTimeout(() => abort.abort(new DOMException("Stream idle timeout", "TimeoutError")), IDLE_TIMEOUT_MS);
    };

    let finishReason: string | null = null;
    let sawDone = false;
    try {
      for await (const data of readSseData(res.body, abort.signal)) {
        touch();
        if (data === "[DONE]") {
          sawDone = true;
          break;
        }
        let chunk: CompletionChunk & { object?: string; error?: unknown; message?: unknown };
        try {
          chunk = JSON.parse(data) as typeof chunk;
        } catch {
          continue;
        }
        if (chunk.error || chunk.object === "error") {
          throw new ProviderError("unavailable", "Mistral reported an error mid-stream.");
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
    } catch (err) {
      if (req.signal.aborted) throw req.signal.reason ?? err;
      if (err instanceof ProviderError) throw err;
      throw new ProviderError("unavailable", `Stream interrupted: ${(err as Error).name === "TimeoutError" ? "idle timeout" : (err as Error).message}`);
    } finally {
      clearTimeout(idle);
    }
    if (req.signal.aborted) throw req.signal.reason ?? new DOMException("Aborted", "AbortError");
    if (abort.signal.aborted) throw new ProviderError("unavailable", "Stream interrupted: idle timeout");
    if (!sawDone && !finishReason) throw new ProviderError("unavailable", "The stream ended before the reply was complete.");
    yield { type: "done", finishReason };
  }

  /** GET /v1/models — free, used for "Test connection" and the model list. */
  async listModels(): Promise<ProviderModelInfo[]> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/v1/models`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        signal: AbortSignal.timeout(15_000),
        redirect: "error",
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
