# PinAI — development log

Living tracker so work can resume after an interruption. See also docs/RAPPORT_FINAL.md (hand-off report).

## Status at hand-off (2026-11-24, ~02:00)

| Area | State |
|---|---|
| Marketing, pricing, legal drafts, 404 | done, 2 audit rounds |
| Auth (sign-up/in/out, reset, change password, first-admin /setup) | done, e2e-tested |
| Chat (streaming, stop, edit, regenerate, search, rename, pin, delete, titles, reasoning, markdown/tables/KaTeX/shiki, mobile) | done, e2e-tested in demo mode |
| Account (profile, preferences, usage, plan) | done |
| Admin (overview, users, provider, models, settings, audit) | done |
| Credit ledger + provider budget | done, unit/integration + e2e tested (incl. concurrency) |
| Mistral integration | implemented per official docs, mocked-HTTP tests; **not yet called live** (needs the owner's key in Admin → Provider) |
| Reviews | core review (Fable) fixed; visual audits round 1 (Hydrogen + Fable) and round 2 (Argon) fixed; final security audit (Fable) High/Medium fixed |
| Accessibility | axe WCAG 2.1 AA: no serious/critical issues on 22 page/theme combinations |
| Deployment | production build as systemd user service `pinai`, bound to Tailscale 100.98.240.94:3000; DB wiped to a clean state (models only); setup token generated |
| CI | workflow present; GitHub refuses to start jobs (account billing / spending limit) |

## Remaining / next

1. Connect Mistral and validate live (both models, reasoning values, usage-in-stream).
2. Confirm the real plan quota (weekly vs monthly) and set it in Admin → Provider.
3. Fix GitHub Actions billing so CI runs.
4. HTTPS on the tailnet (`sudo tailscale set --operator=t3code`, then `tailscale serve`), then `SESSION_COOKIE_SECURE=true`.
5. Stripe integration; Redis for rate limits + in-flight registry before running several instances; script CSP with nonces.

## Decisions

- **Stack:** Next.js 16 App Router (Node runtime), React 19, Tailwind v4 with custom tokens, Drizzle + PostgreSQL 17, zod, argon2id (`@node-rs/argon2`), motion, Phosphor icons, react-markdown + remark-gfm/math + KaTeX + shiki, Vitest, Playwright. `cacheComponents` is off — session-heavy app, simpler mental model.
- **Auth:** hand-rolled (Lucia-style) opaque session tokens, SHA-256 hashed in DB, httpOnly SameSite=Lax cookie, 30-day sliding expiry. CSRF: Origin check on all non-GET route handlers; server actions use Next's built-in origin check.
- **First admin:** no predefined credentials anywhere. `/setup` needs a one-time token stored only on the server in `.data/setup-token` (mode 600); `pnpm admin:setup-token` prints it; `pnpm admin:promote <email>` is the shell-access alternative.
- **Money:** integer micro-dollars everywhere. Model prices stored per 1M tokens.
- **Credits:** per-user weekly window anchored on plan activation; lazy roll-over inside the same row lock; not cumulative. Reservation = input estimate (chars/3) + max output tokens × price; if the wallet or provider can't cover it, `max_tokens` shrinks to what is affordable (min 256) — never overspends. Settlement uses provider-reported token counts (`cost_source = provider_usage`) or a flagged estimate (`estimated`, `needs_reconciliation = true`) when the stream was stopped / usage missing. Orphaned reservations (> 15 min) are released without charging the user; provider ledger keeps the reserved amount conservatively and flags it.
- **Provider budget:** each provider account has budget + reserve + period (weekly|monthly). Subscribers can only consume `budget − reserve`; admin tests may use the reserve. Max active subscriptions defaults to 10 and is validated against `(budget − reserve) / weekly allowance` unless over-allocation is explicitly enabled (audited).
- **Mistral terms (see docs/research/mistral.md):** Le Chat / Vibe consumer terms forbid sharing/reselling subscription access. So a `plan_key` account is admin-only (`allow_subscribers = false`, enforced in the reservation transaction). Opening live models to subscribers requires a `api_key` (La Plateforme commercial key) **and** an explicit confirmation. There is no official API to read the remaining plan quota → the budget/period are admin-configured and tracked by our ledger; an "align period" action exists.
- **Reasoning:** `reasoning_effort` per model, configurable (`off`/`on` values). DeepSeek: none/high. GLM 5.3 Flash: low/high (no documented "none").
- **Usage in stream:** we send `stream_options.include_usage` and transparently retry without it if the API rejects it (docs are contradictory); missing usage → estimate + flag.
- **Demo mode:** `app_settings.provider_mode = demo|live`, switchable from the admin without redeploy. Demo replies always say they are not from the selected model; usage is recorded with `cost_source = demo` (counts toward the user's weekly credit so quotas can be tested; never toward the provider budget).
- **Privacy:** admins see metadata and usage, never conversation content. Logger redacts sensitive keys and never receives message text.

## Problems encountered

- No `npm`/compose on the host: installed Node 24 LTS in `~/.local/node` (checksum-verified), pnpm via npm; Postgres runs via `docker run` (compose file kept for other machines).
- `tsx` scripts with top-level await need `.mts`.
- Next dev servers can't share one `.next` dir → a single shared dev server on 127.0.0.1:3000 for all agents.

## Review fixes applied (core-review-1)

C1/H1/M3: chat pipeline now plans read-only → reserves → commits under a per-conversation advisory lock → streams → settles in `finally`; commit failure releases the reservation; deleting a conversation aborts its generation first; settlement tolerates a deleted message. H2: orphan provider charge happens inside `settleCredits` (single transition). H3: first-byte timeout cleared on headers + 120 s idle watchdog. H4: `periodReserved` always decremented. H5: `heartbeat_at` column bumped every 2 s; stale detection uses it. M2: bootstrap drops sessions/reset tokens of a pre-registered owner email. M4: streams without `[DONE]`/finish reason or with in-stream errors are failures. M5: forgot-password no longer awaits mail (timing); rate-limit IPs only trusted with TRUST_PROXY. M6: context budget respects the model window; token estimate counts non-ASCII chars as 1 token. L1, L3, L4, L6 fixed. Not changed: M1 (subscription slots are a policy cap, serving is gated separately — documented), L2 (admins are trusted to use the owner's plan key), L5, L7 (single instance; documented in ARCHITECTURE.md).

## Tests

- `pnpm test`: 19 unit/integration tests — money, windows, titles, Mistral SSE parsing (thinking chunks, usage, stream_options fallback, error mapping), credit ledger (no-plan refusal, settle/idempotence, **25 concurrent reservations never exceed the allowance**, max-token shrinking, provider reserve, plan-key lock-out, weekly renewal, orphan release).
- `pnpm test:e2e`: API suite (13: auth, reset, CSRF, no-plan refusal, send/regenerate/edit/rename/delete/search, stop, provider failure simulation, quota exhaustion + weekly renewal, concurrent sends, IDOR, admin protection, anonymous 401), UI suite (5: landing/pricing, browser sign-up → blocked → plan → chat with table → reload persistence, Stop button, admin redirect, private-page redirect), a11y suite (axe on 22 page/theme combinations).
- Smoke: demo chat stream end-to-end via curl (meta → reasoning → text → done), usage summary, conversation list + auto-title.

## Dev accounts

During development the local database had admin@/sub@/free@pinai.local test accounts. **They were deleted before hand-off** (database truncated, models kept). To recreate a local test subscriber: `pnpm db:seed --dev`.

