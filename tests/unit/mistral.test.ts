import { afterEach, describe, expect, it, vi } from "vitest";
import { MistralProvider } from "@/server/providers/mistral";
import { ProviderError, type StreamEvent } from "@/server/providers/types";

function sse(chunks: unknown[]) {
  const body = chunks.map((c) => `data: ${typeof c === "string" ? c : JSON.stringify(c)}\n\n`).join("");
  return new Response(new ReadableStream({ start(ctrl) { ctrl.enqueue(new TextEncoder().encode(body)); ctrl.close(); } }), {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

async function collect(gen: AsyncGenerator<StreamEvent>) {
  const out: StreamEvent[] = [];
  for await (const e of gen) out.push(e);
  return out;
}

const req = () => ({ providerModelId: "m", messages: [{ role: "user" as const, content: "hi" }], maxTokens: 100, reasoningEffort: "high", signal: new AbortController().signal });

afterEach(() => vi.restoreAllMocks());

describe("MistralProvider.stream", () => {
  it("parses thinking chunks, string deltas and usage", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      sse([
        { choices: [{ delta: { content: [{ type: "thinking", thinking: [{ type: "text", text: "Let me think." }] }] } }] },
        { choices: [{ delta: { content: [{ type: "thinking", thinking: [{ type: "text", text: " Done." }] }, { type: "text", text: "Hel" }] } }] },
        { choices: [{ delta: { content: "lo" }, finish_reason: "stop" }], usage: { prompt_tokens: 12, completion_tokens: 34 } },
        "[DONE]",
      ]),
    );
    const events = await collect(new MistralProvider("k", "https://x.test").stream(req()));
    expect(events).toEqual([
      { type: "reasoning", text: "Let me think." },
      { type: "reasoning", text: " Done." },
      { type: "text", text: "Hel" },
      { type: "text", text: "lo" },
      { type: "usage", inputTokens: 12, outputTokens: 34 },
      { type: "done", finishReason: "stop" },
    ]);
    const body = JSON.parse((fetchMock.mock.calls[0]![1] as RequestInit).body as string);
    expect(body).toMatchObject({ model: "m", stream: true, max_tokens: 100, reasoning_effort: "high" });
  });

  it("retries without stream_options when the API rejects it", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: [{ loc: ["body", "stream_options"], msg: "Extra inputs are not permitted" }] }), { status: 422 }))
      .mockResolvedValueOnce(sse([{ choices: [{ delta: { content: "ok" } }] }, "[DONE]"]));
    const events = await collect(new MistralProvider("k", "https://y.test").stream(req()));
    expect(events.find((e) => e.type === "text")).toEqual({ type: "text", text: "ok" });
    const second = JSON.parse((fetchMock.mock.calls[1]![1] as RequestInit).body as string);
    expect(second.stream_options).toBeUndefined();
  });

  it("maps HTTP errors to provider error codes", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ detail: "Invalid API Key" }), { status: 401 }));
    await expect(collect(new MistralProvider("k", "https://z.test").stream(req()))).rejects.toMatchObject({ code: "auth" });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ message: "Rate limit exceeded" }), { status: 429, headers: { "retry-after": "7" } }));
    const err = await collect(new MistralProvider("k", "https://z.test").stream(req())).catch((e) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err).toMatchObject({ code: "rate_limited", retryAfter: 7 });
  });

  it("lists models from {data:[...]} and bare arrays", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({ object: "list", data: [{ id: "a", aliases: ["b"] }] })));
    expect((await new MistralProvider("k").listModels())[0]).toMatchObject({ id: "a", aliases: ["b"] });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify([{ id: "c" }])));
    expect((await new MistralProvider("k").listModels())[0]!.id).toBe("c");
  });
});
