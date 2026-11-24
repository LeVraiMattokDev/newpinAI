/** Small client helper for the JSON auth/account endpoints. */
export type ApiResult<T = Record<string, unknown>> =
  | { ok: true; data: T }
  | { ok: false; message: string; fields: Record<string, string>; code: string; status: number };

type ErrorBody = { error?: { code?: string; message?: string; details?: { issues?: { path: string; message: string }[] } } };

export async function sendJson<T = Record<string, unknown>>(url: string, body: unknown, method: "POST" | "PATCH" = "POST"): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    return { ok: false, message: "Could not reach PinAI. Check your connection and try again.", fields: {}, code: "network", status: 0 };
  }
  const json = (await res.json().catch(() => ({}))) as ErrorBody & T;
  if (res.ok) return { ok: true, data: json as T };
  const fields: Record<string, string> = {};
  for (const issue of json.error?.details?.issues ?? []) {
    if (issue.path && !fields[issue.path]) fields[issue.path] = issue.message;
  }
  const hasFields = Object.keys(fields).length > 0;
  return {
    ok: false,
    message: json.error?.message && !hasFields ? json.error.message : hasFields ? "Check the highlighted fields." : "Something went wrong. Try again.",
    fields,
    code: json.error?.code ?? "unknown",
    status: res.status,
  };
}

/** Only same-site relative paths: starts with "/" but not "//" or "/\". */
export function safeNext(next: string | null | undefined, fallback = "/chat"): string {
  if (!next || !next.startsWith("/") || next.length > 500) return fallback;
  // Reject control characters and backslashes (browsers strip/normalise them into "//host").
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  try {
    const base = "https://pinai.invalid";
    const url = new URL(next, base);
    if (url.origin !== base) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
