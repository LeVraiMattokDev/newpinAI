# Architecture

## Request flow: one chat turn

```
Browser ──POST /api/chat (JSON)──▶ route handler (origin check, auth, rate limit, zod)
                                     │
                                     ▼
                     chat/service.startChat
   1. resolveRoute(model)  → demo provider (mode=demo) or provider account (mode=live)
   2. plan()               → read-only: what the conversation will look like after send/edit/regenerate
   3. reserveCredits()     → one transaction: lock wallet (+ provider account), roll windows,
                             check plan / quota / provider ceiling, shrink max_tokens if needed,
                             insert usage_event(status=reserved)
   4. commit()             → transaction + per-conversation advisory lock: write messages,
                             insert assistant message (status=streaming)
   5. stream               → provider.stream() → SSE events to the browser
                             (partial text persisted + reservation heartbeat every 2 s)
   6. finally: settle      → message finalised; settleCredits() with provider-reported usage
                             (or a flagged estimate); reservation released on both ledgers
   7. after(): autoTitle   → first exchange only
```

If step 3 fails, nothing has been written. If step 4 fails, the reservation is released. If the process dies during step 5, the stale-reservation sweeper (no heartbeat for 15 min) releases the reservation without charging the user and flags it for reconciliation.

## Data model (PostgreSQL)

- `users`, `sessions` (hashed tokens), `password_reset_tokens` (hashed, single use)
- `subscriptions`: manual or Stripe source; at most one active per user (partial unique index)
- `credit_wallets`: one row per user with the current weekly window (`allowance`, `used`, `reserved`)
- `provider_accounts`: encrypted key, credential type, budget/reserve/period, subscriber cap, `allow_subscribers`, period counters
- `models`: public slug ↔ provider model id, prices (µ$ per 1M tokens), reasoning values, enabled flag
- `conversations`, `messages`: position-ordered; edit/regenerate truncate after a position
- `usage_events`: the ledger, one row per provider call, with reservation, cost, tokens, `cost_source` (provider_usage / estimated / demo) and reconciliation flag
- `app_settings`: runtime settings (provider mode, plan allowance, sign-ups, over-allocation)
- `audit_logs`, `provider_events`

## Extending

- **New provider:** implement `ChatProvider` (`src/server/providers/types.ts`), add the kind to the `provider_kind` enum (migration), handle it in `registry.instantiate()`, and add a connect form in the admin.
- **New model:** insert a `models` row (or extend `scripts/seed.mts`). Admins can edit names, ids, prices and reasoning values.
- **Payments:** create subscriptions with `source = 'stripe'` from webhooks and set `current_period_end`. `hasActiveSubscription` already honours it.
- **Multiple instances:** move the in-process rate limiter and the in-flight registry (`stopGeneration`) to Redis. Everything else is stateless or in Postgres.
- **Locales:** see `src/i18n/config.ts`.
