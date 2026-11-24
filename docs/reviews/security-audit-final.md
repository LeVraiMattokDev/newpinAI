# PinAI final pre-launch security audit (2026-11-24)

Read-only audit of `src/app`, `src/server`, `src/components`, config, scripts and git history (32 commits). Findings marked **[live]** were reproduced against the dev server with two throwaway accounts (`sec-a…`/`sec-b…@pinai.local`, left in the dev DB with no plan); the rest are traced in code. Chat paths were not exercised live: the throwaway accounts have no plan and existing accounts were not touched.

No Critical finding. Two High, four Medium.

## High

### H1. Rate limits share one global bucket, so 20 requests lock everyone out of sign-in
`src/server/lib/http.ts:68-72`, `src/app/api/auth/*/route.ts`, `deploy/pinai.service`

- The M5 fix makes `clientIp()` return the constant `"direct"` unless `TRUST_PROXY=true` (unset in `.env`, `false` in `.env.example`).
- In production (multiplier 1) the whole site shares `signin:direct` (20 per 15 min), `signup:direct` (20/h), `forgot:direct` (5/h) and `reset:direct` (10/h). One anonymous client sending 20 bad sign-ins every 15 minutes blocks all logins; 5 requests an hour block all password resets.
- With `TRUST_PROXY=true` the left-most `X-Forwarded-For` value is used. Proxies that append (nginx `$proxy_add_x_forwarded_for`) pass the client's own value through, so the per-IP limit is bypassed.
- **Fix:** behind a proxy, take the right-most hop the proxy added (or `X-Real-IP`); without one, use the socket address. Refuse to start in production when neither is available. Keep the per-email bucket.

### H2. The dev server listens on every interface with a documented admin password
`package.json:6` (`next dev`), `docs/DEVELOPMENT_LOG.md:54`

- **[live]** `curl http://138.195.139.47:3000/sign-in` returns 200 from the host; the process is bound to `*:3000`. I could not check whether a firewall blocks it from outside.
- `admin@pinai.local` / `devpassword-123` is in the repo and in git history, and dev mode multiplies rate limits by 50.
- **Fix:** run `next dev -H 127.0.0.1` now. Before hand-off, wipe those accounts as planned and never reuse that database or password.

## Medium

### M1. Open redirect through `?next=` with a tab character
`src/components/auth/api.ts:32-35`, `src/app/(auth)/sign-in/page.tsx:15`, `src/components/auth/sign-in-form.tsx:30`

- **[live]** signed in, `GET /sign-in?next=/%09/evil.com` answers `307` with `Location: /<TAB>/evil.com`. URL parsers strip tabs: `new URL("/\t/evil.com", base)` gives `http://evil.com/`. The same value reaches `router.replace(next)` after a fresh login.
- `next=/%0a…` makes the page return 500 instead.
- **Fix:** in `safeNext`, reject any character `<= 0x20` or `\`, then require `new URL(next, "http://x").origin === "http://x"`.

### M2. No request size limit, and conversations grow without bound
`src/server/lib/http.ts:29`, `src/server/chat/service.ts:119`, `src/server/chat/queries.ts:74`

- **[live]** a 20 MB JSON body sent unauthenticated to `/api/auth/sign-in` and `/api/auth/forgot-password` was fully buffered and parsed (401 / 200 in about 0.37 s). On sign-in the parse happens before the rate limit.
- A subscriber can also append 100 kB messages indefinitely. Every chat request and every `GET /api/conversations/:id` (no rate limit) loads all rows of the conversation into memory.
- **Fix:** in `parseJson`, reject by `Content-Length` and read the stream with a hard cap (about 256 kB; 16 kB for auth routes). Cap messages or total characters per conversation, and load history newest-first with a limit.

### M3. Older reset links stay valid after a successful reset
`src/server/auth/service.ts:88-101,60-68`

- **[live]** two reset tokens requested; the first reset the password, replay of it was refused, but the second (older-issued sibling) then reset the password again. Tokens also survive a normal password change.
- Someone holding an earlier email link can retake the account for up to an hour after the owner recovers it.
- **Fix:** in `resetPassword` and `changePassword`, delete or mark used every `password_reset_tokens` row for the user in the same transaction. Delete previous tokens when issuing a new one.

### M4. The example env ships the insecure cookie setting, and it also turns off HSTS
`.env.example:15`, `next.config.ts:11`, `src/server/env.ts`

- Copying `.env.example` to production yields a session cookie without `Secure` and no `Strict-Transport-Security`. Nothing fails or warns.
- **Fix:** comment the line out in the example. Throw at startup when `NODE_ENV=production`, `APP_URL` is https and the value is `false`. Consider the `__Host-` cookie prefix.

## Low

- **L1. Origin check trusts `X-Forwarded-Host`** (`http.ts:13`). **[live]** `Origin: http://evil.com` plus `X-Forwarded-Host: evil.com` passes. Browsers cannot add that header cross-site, so this is hardening: honour it only with `TRUST_PROXY`, and compare against `APP_URL`.
- **L2. Provider base URL allows SSRF by an admin** (`admin/service.ts:297-298`, `providers/mistral.ts:67,174`). Only `https://` is required. `fetch` follows redirects, so a host that redirects to `http://169.254.169.254/…` or an internal service is reachable, and parts of the response land in `availableModels` and `lastError`. Acceptable for admins; set `redirect: "error"` and reject private or loopback addresses, or allowlist the host.
- **L3. Account enumeration.** **[live]** sign-up answers "An account with this email already exists". Forgot-password takes about 30-45 ms for a real account against 18 ms otherwise (`auth/service.ts:74-83` awaits two inserts).
- **L4. No script CSP** (`next.config.ts:10`). There is no `script-src`, so nothing backstops an XSS. Add a nonce-based policy.
- **L5. Free input tokens.** Stopping before the provider's first byte releases the reservation (`chat/service.ts:357,373`), though the provider may bill the prompt. Charge the input estimate once the request has been sent.
- **L6. `rehype-katex` bundles `katex` < 0.18.2** (GHSA-238p-pmpm-9mq7, low). This is the only `pnpm audit --prod` result. Add a pnpm override.
- **L7. Audit view can be flooded.** Sign-ups and reset requests write audit rows, and `/admin/audit` shows the latest 200. Filter by actor role or paginate.
- **L8. Sessions** slide forever with no absolute lifetime. Suspending a user deletes sessions but does not abort a running generation.

## Verified sound

- **Fixes from core-review-1** are present in code: settle in `finally`, release on commit failure, per-conversation lock and busy check, abort on delete, single-transition settlement, heartbeat-based stale detection, stream timeouts, bootstrap dropping a pre-registered owner's sessions and reset tokens.
- **Admin authorisation [live]:** all 17 server actions, called directly by action id as a non-admin and anonymously, returned "Administrator access required." / "Please sign in.". A cross-origin action POST is rejected by Next. Every admin page redirects non-admins; the role is read from the database per request.
- **CSRF [live]:** route handlers reject a missing or foreign `Origin`.
- **Sessions [live]:** 256-bit token, SHA-256 at rest, `HttpOnly`, `SameSite=Lax`, new token on sign-in, sign-out invalidates server-side, password change and reset kill other sessions, suspended users resolve to no session.
- **Reset tokens [live]:** 256-bit, hashed, one hour, single use under `FOR UPDATE`; the link is built from `APP_URL`, not the Host header.
- **Setup:** 192-bit token in a mode-600 file, constant-time compare, advisory lock, 404 once an admin exists.
- **IDOR:** every conversation, message, stop and usage query is scoped by `userId`; unknown ids give 404.
- **Secrets:** AES-256-GCM with a random IV; DTOs drop `encryptedSecret`; upstream bodies are not stored; the logger redacts; errors are generic. Git history holds no real secret (`.env` never committed).
- **XSS:** no `rehype-raw`; react-markdown's default URL filter; KaTeX `trust` off; images become links; shiki escapes its input; titles, user text and audit metadata render as React text.
- **Headers [live]:** `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, referrer and permissions policies.
- **Quota:** no-plan users are refused before any write **[live]**; reservations serialise on row locks; cost is computed server-side only.
