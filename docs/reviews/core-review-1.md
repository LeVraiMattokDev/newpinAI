# PinAI server core: adversarial review 1 (2026-11-24)

Read-only review. Nothing was run; every finding is from reading the code, so the failure scenarios are traced, not reproduced.

## Critical

### C1. Deleting the conversation (or regenerating/editing) mid-stream gives a free generation and burns the shared budget
`src/server/chat/service.ts:310-318`, `src/server/billing/credits.ts:291,304-330`, `src/server/chat/queries.ts:118`, `service.ts:109-120`

- **Scenario:** a user starts a generation, then calls `DELETE /api/conversations/:id` (or `regenerate`/`edit` from a second tab). The streaming assistant row is deleted, but the stream keeps delivering text. At the end, `settleCredits` writes `messageId: assistant.id`, which violates the `usage_events.message_id` foreign key. The transaction rolls back, `run()` throws, and the route only logs `chat_stream_crash`.
- **Result:** the reservation stays `reserved`. After 15 minutes `releaseStaleReservations` settles it at cost 0 for the user and adds the full `reservedAmount` (up to $0.50) to the provider's `periodUsed`.
- **Impact:** unlimited free output, and roughly 600 such requests mark a $300 weekly budget as exhausted for every subscriber. An honest double-click on "regenerate" triggers the same path.
- **Fix:**
  1. In `settleCredits`, only set `messageId` if the row still exists (`(select id from messages where id = $1)`), or catch `23503` and retry with null.
  2. Move message finalisation and settlement into a `finally`, so settlement runs even when the message update throws.
  3. Reject `send`/`edit`/`regenerate` with 409 while the conversation has a live `streaming` message (take `pg_advisory_xact_lock(hashtext(conversationId))` in `prepare`), and abort the `inflight` controllers in `deleteConversation`.
  4. For orphans, charge the user an estimate from the persisted partial `messages.content` instead of 0.

## High

### H1. Any throw between `reserveCredits` and the generator orphans the reservation
`service.ts:188-208`

- **Scenario:** two concurrent `send`s in one conversation. Request A computes its assistant position from stale history (`lastPosition + 1`), which collides with B's user message on `messages_conversation_position`. The insert throws after the reservation was made.
- **Result:** wallet funds are locked for 15 minutes, then the provider ledger is charged the full reservation for a request that never reached Mistral.
- **Fix:** wrap everything after `reserveCredits` in try/catch that settles at `cost: 0` with a new "released" path that does not touch `periodUsed`. Allocate positions inside the per-conversation lock from C1.

### H2. `releaseStaleReservations` double-charges the provider ledger
`credits.ts:166,306-329`

- **Scenario:** it runs unlocked at the start of every `reserveCredits`. Two concurrent requests select the same stale rows. The second `settleCredits` no-ops, but its separate transaction still runs `periodUsed += e.amount`. The same happens when a real settlement lands between the select and the loop.
- **Fix:** have `settleCredits` return whether it transitioned the row, and apply the conservative provider charge inside that same transaction (e.g. a `providerCost` field in `Settlement`). Select stale rows with `FOR UPDATE SKIP LOCKED`.

### H3. The 60-second "time to first byte" timeout kills every stream longer than 60 seconds
`src/server/providers/mistral.ts:46-52`

- **Scenario:** `AbortSignal.timeout` is passed to `fetch`, so it also aborts the response body. A reasoning reply longer than 60 seconds rejects in `reader.read()` with `TimeoutError`. `controller.signal.aborted` is false, so the user gets status `error` / "internal" and is billed an estimate.
- **Fix:** use a private `AbortController` with `setTimeout`, and `clearTimeout` once `fetch` resolves. Then add an idle timeout per `reader.read()` (e.g. 90 seconds), mapped to `ProviderError("unavailable")`.

### H4. `periodReserved` leaks permanently at every provider window change
`credits.ts:98-104,273-276`; `src/server/admin/service.ts:426-432`

- **Scenario:** rollover resets `periodUsed` but keeps `periodReserved`. Settlement of an event from the old window then skips the decrement (`sameProviderWindow` is false). Each request in flight at rollover, or at an admin `setProviderPeriod`, removes up to $0.50 of capacity forever.
- **Fix:** always decrement `periodReserved`; gate only `periodUsed` on the window. Better, charge late settlements to the current window, since the provider bills at completion.

### H5. Stale release is keyed on `createdAt`, so a live long stream is zeroed
`credits.ts:11,305-309`

- **Scenario:** once H3 is fixed, a generation running longer than 15 minutes is settled at cost 0 by any other user's request. The real settlement then no-ops (`status !== "reserved"`), so the generation is free.
- **Fix:** add a `heartbeatAt` column on `usage_events`, bumped in the existing 2-second flush, and use it as the cutoff. Also cap total stream duration below the cutoff.

## Medium

### M1. The subscription cap is not bound to real capacity
`credits.ts:126-131`; `admin/service.ts:219-225,277-289,436,497-501`

- `subscriptionCapacity` sums `maxActiveSubscriptions` over all enabled accounts, including plan-key accounts with `allowSubscribers = false`. A personal key therefore yields 10 sellable slots by default.
- `assertCoverage` is not re-run when `weeklyAllowance` is raised, when an account is disabled or disconnected, or when the max is lowered below the active count. It also ignores `weeklyAllowanceOverride` (up to $1000).
- **Fix:** count only `enabled AND allowSubscribers` accounts. Compute needed capacity as the sum of each active subscriber's effective allowance. Re-check in `updatePlanSettings`, `setAllowanceOverride`, disable and disconnect.

### M2. Bootstrap can hand an attacker an admin session
`src/server/auth/bootstrap.ts:50-54`

- **Scenario:** sign-up has no email verification. An attacker pre-registers the owner's email before `/setup` is completed. `createFirstAdmin` promotes that existing row, and the attacker's existing session becomes an admin session.
- **Fix:** in the same transaction, delete `sessions` and `password_reset_tokens` for `existing.id`, or refuse to promote an existing account.

### M3. `prepare()` mutates the conversation before credits are reserved
`service.ts:183-195,109-120`

- **Scenario:** a `regenerate` with an empty wallet deletes the old reply, then fails with `quota_exhausted`. A failed `send` leaves a user message behind, so a retry duplicates it.
- **Fix:** resolve and validate first, reserve, then apply the mutation. Roll back or release on failure.

### M4. Truncated streams are recorded as `complete`
`src/server/providers/sse.ts:10`, `mistral.ts:89-97`, `service.ts:259-270`

- An abort seen at `sse.ts:10` returns silently, as does an upstream close without `[DONE]` or `finish_reason`. In-stream error objects (no `choices`) are skipped.
- **Fix:** after the loop, set `stopped` if `controller.signal.aborted`. In the provider, throw `ProviderError("unavailable")` when the stream ends with `finishReason === null`, and map chunks carrying `object: "error"` or `message`.

### M5. Rate limits are keyed on a spoofable header, and accounts can be enumerated
`src/server/lib/http.ts:64-66`; `src/server/auth/service.ts:28-30,72-83`

- `clientIp` takes the first `X-Forwarded-For` value. Rotating it gives unlimited sign-ups, reset emails and argon2 work.
- `requestPasswordReset` awaits `sendMail` only for existing users, which is a timing oracle. Sign-up returns an explicit "already exists".
- **Fix:** take the client IP from the right-most hop behind a configured trusted-proxy count. Add a per-email limit to forgot-password. Send the mail via `after()`.

### M6. The context budget ignores the model, and token estimates undercount
`service.ts:14,150,285`; `credits.ts:139-142`

- The 128k budget ignores `model.contextWindow`, so smaller models return 400.
- `chars/3` undercounts CJK and emoji roughly threefold, so real cost can exceed the reservation. The stopped-request estimate uses `chars/4`.
- **Fix:** budget as `contextWindow - maxOutputTokens`. Estimate as `max(chars/3, UTF-8 bytes/3)`, and use the same estimator for stopped requests.

## Low

- **L1. Titles on always-thinking models** (`src/server/chat/titles.ts:68,80`): 24 `max_tokens` with `reasoning.off = null` is spent on thinking, so the user pays for an empty title every time. Skip LLM titles when `reasoning.off` is null, or raise the cap.
- **L2. Any admin can use a personal plan key** (`credits.ts:184`): `isAdmin` bypasses `allowSubscribers`. Restrict plan-key accounts to the connecting admin, and add `CHECK (NOT (allow_subscribers AND credential_type = 'plan_key'))`.
- **L3. Last-admin race** (`admin/service.ts:208-212`): two admins demoting each other concurrently leave zero admins, and the setup token is already burned. Take an advisory lock.
- **L4. Upstream 422 bodies echo user input** (`mistral.ts:23-34,75-76`; `src/server/providers/health.ts:15`; `titles.ts:101`): the echoed `input` reaches `provider_events` and logs, and an echoed "stream_options" string would disable usage reporting for the whole process. Store only `detail[].msg` and `loc`, and test `loc` rather than the raw body.
- **L5. Window resets and expiry** (`admin/service.ts:179-183,230-235`; `credits.ts:111-117`): `assignSubscription` and `resetUserWeek` reset the window without accounting for in-flight reservations, so those settle free. `hasActiveSubscription` ignores `currentPeriodEnd`.
- **L6. 403 marks the account as errored** (`mistral.ts:28`, `health.ts:19`): a per-model tier 403 is mapped to `auth`. Only 401 should flip account status.
- **L7. Single-instance state** (`service.ts:49`, `src/server/lib/rate-limit.ts`): stop and rate limits are in-process. Fail loudly if more than one instance is deployed.

## Checked and sound

- **Lock ordering:** event, then wallet, then provider. `reserveCredits` takes wallet then provider; `assignSubscription` takes its advisory lock then the wallet. No deadlock cycle.
- **IDOR:** every conversation, message, stop and usage path is scoped by `userId`.
- **CSRF:** the Origin check covers all mutating routes.
- **Admin:** every server action goes through `requireAdmin`, and the role is read from the database on each request.
- **Secrets:** DTOs strip `encryptedSecret`, and no key reaches logs or responses.
- **Sessions:** tokens are hashed at rest and rotated on sign-in.
- **Client disconnect:** the SSE route drains the generator, so accounting completes.
- **Money:** integer micro-dollar arithmetic stays inside 2^53.
