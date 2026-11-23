import type { ClientEvent } from "@/server/chat/service";

export type { ClientEvent };

/** Browser-side event fired whenever credits may have changed (after a generation, admin action…). */
export const USAGE_CHANGED_EVENT = "pinai:usage-changed";
export const notifyUsageChanged = () => window.dispatchEvent(new Event(USAGE_CHANGED_EVENT));

export type ApiError = { code: string; message: string; details?: Record<string, unknown> };

export class ChatHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly error: ApiError,
  ) {
    super(error.message);
  }
}

/**
 * POST /api/chat and iterate the server-sent events. Throws ChatHttpError when the
 * request is refused before streaming (no plan, quota, validation, rate limit…).
 * Abort the signal to stop reading; call /api/chat/stop to stop generation server-side.
 */
export async function* streamChat(body: unknown, signal?: AbortSignal): AsyncGenerator<ClientEvent> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    let error: ApiError = { code: "internal", message: "Request failed." };
    try {
      error = ((await res.json()) as { error: ApiError }).error ?? error;
    } catch {}
    throw new ChatHttpError(res.status, error);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const frame = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const data = frame
        .split("\n")
        .filter((l) => l.startsWith("data: "))
        .map((l) => l.slice(6))
        .join("\n");
      if (data) yield JSON.parse(data) as ClientEvent;
    }
  }
}
