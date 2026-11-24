<img src="public/icon.svg" width="40" height="40" alt="">

# PinAI

Two fast models — **DeepSeek V4.1 Flash** and **GLM 5.3 Flash** — for **$10/month**, with **$20 of usage credit renewed every week**.
This repository contains the marketing site, the chat application, account and usage pages, and the private administrator dashboard.

- Next.js 16 (App Router, Node runtime) · React 19 · TypeScript (strict)
- PostgreSQL 17 + Drizzle ORM (SQL migrations in `drizzle/`)
- Tailwind CSS v4 with the custom **Datum** design system (`docs/design/design-system.md`)
- Mistral AI as the first model provider, behind a modular provider layer, plus a clearly labelled demo provider
- Vitest (unit + integration) and Playwright (end-to-end)

## Quick start

Requirements: Node ≥ 20.9 (24 LTS recommended), pnpm 10, Docker (or any PostgreSQL 17).

```bash
pnpm install

# 1. Database (Docker Compose, or the equivalent `docker run` below)
docker compose up -d
#   docker run -d --name pinai-postgres -e POSTGRES_USER=pinai -e POSTGRES_PASSWORD=change-me \
#     -e POSTGRES_DB=pinai -p 127.0.0.1:54329:5432 -v pinai-pg:/var/lib/postgresql/data postgres:17-alpine

# 2. Configuration
cp .env.example .env
#   set DATABASE_URL and generate APP_ENCRYPTION_KEY:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# 3. Schema + model catalog
pnpm db:migrate
pnpm db:seed

# 4. Run
pnpm dev            # http://localhost:3000
```

### Create the first administrator

No administrator account or password exists in the repository. While no administrator exists:

1. Run `pnpm admin:setup-token` on the server. It prints a one-time token (also stored in `.data/setup-token`, mode 600).
2. Open `/setup`, paste the token, and choose your name, email and password. The token is burned once used, and `/setup` returns 404 afterwards.

Alternative with shell access: sign up normally, then run `pnpm admin:promote you@example.com`.

### Connect Mistral

See [`docs/MISTRAL.md`](docs/MISTRAL.md). In short: **Admin → Provider → Connect Mistral**, paste an API key, set the budget, test, then switch **Demo → Live** in the same page. No code change or redeploy is needed.

Important: Mistral's consumer terms (Le Chat / Vibe plans) forbid sharing or reselling subscription access. A personal **plan key** therefore stays **admin-only** in PinAI. Serving subscribers needs a **commercial API key** from La Plateforme and an explicit confirmation in the admin.

## Running it persistently (single host)

`deploy/pinai.service` is a systemd **user** unit that runs the production build (`pnpm build` first):

```bash
cp deploy/pinai.service ~/.config/systemd/user/   # set PINAI_HOST (bind address) inside
systemctl --user daemon-reload && systemctl --user enable --now pinai
journalctl --user -u pinai -f                      # logs
# after pulling changes:  pnpm install && pnpm db:migrate && pnpm build && systemctl --user restart pinai
```

On the current host it binds to the Tailscale address only (`100.98.240.94:3000`), so it is reachable from the tailnet and not from the public internet. Plain HTTP inside the tailnet is encrypted by WireGuard; for HTTPS run once `sudo tailscale set --operator=$USER`, then `tailscale serve --bg --https=10443 http://100.98.240.94:3000`, and set `APP_URL=https://<machine>.<tailnet>.ts.net:10443`, `SESSION_COOKIE_SECURE=true`. The development server (`pnpm dev`) can run alongside it on another port (`pnpm dev -p 3001 -H 127.0.0.1`).

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js development server / production build / production server |
| `pnpm lint` · `pnpm typecheck` | ESLint · TypeScript |
| `pnpm test` | Unit + integration tests (uses a separate `<db>_test` database, migrated automatically) |
| `pnpm test:e2e` | Playwright tests against a running server (`E2E_BASE_URL`, default `http://127.0.0.1:3000`). Demo mode only, no real credits |
| `pnpm db:generate` · `pnpm db:migrate` | Create / apply SQL migrations |
| `pnpm db:seed` | Insert the launch models if missing (`--dev` adds a local test subscriber; refused in production) |
| `pnpm admin:setup-token` · `pnpm admin:promote <email>` | First-admin bootstrap helpers |
| `pnpm check` | lint + typecheck + tests + build (what CI runs) |

## Architecture

```
src/
  app/
    (marketing)/        landing, pricing, terms, privacy
    (auth)/             sign-in, sign-up, forgot/reset password, first-admin setup
    (app)/chat/         chat application
    (app)/account/      profile, preferences, usage, plan
    admin/              admin dashboard (+ actions.ts: server actions, admin-only)
    api/                JSON + SSE route handlers (auth, chat, conversations, models, me)
  components/           ui primitives, brand, marketing, chat, account, admin
  i18n/                 locale config + dictionaries (English shipped)
  lib/                  client-safe helpers (money, cn, chat stream client)
  server/               server-only code
    auth/               argon2id passwords, DB sessions, guards, bootstrap
    billing/            credit wallets, reservations, settlement, usage summaries
    chat/               generation pipeline, conversation queries, titles, model catalog
    providers/          provider interface, Mistral, demo provider, registry, health
    admin/              admin service layer (audited)
    db/                 Drizzle schema + client
    lib/                env, crypto, logger, errors, http helpers, settings, rate limit
drizzle/                SQL migrations
tests/                  unit, integration (real Postgres), e2e (Playwright)
docs/                   design system, research, reviews, development log
```

Key properties:

- **Credits are server-side only.** Each generation reserves credit atomically (row locks on the user's wallet and the provider account), streams, then settles to the provider-reported token usage — or a flagged estimate when the provider did not report usage (stopped/interrupted streams). Weekly windows are non-cumulative. Concurrency is covered by tests.
- **Two quota levels.** Per-user weekly allowance ($20 by default) and a provider budget with a configurable reserve and subscriber cap (10 by default) that cannot over-allocate the budget unless explicitly allowed.
- **Privacy.** Administrators see usage metadata, never conversation content. Logs never contain message text, passwords, tokens or keys. Provider keys are AES-256-GCM encrypted at rest and never sent to the browser.
- **Demo mode** lets the whole product be tested without a provider. Demo replies say so explicitly; their usage is labelled "Demo" and never touches the provider budget.
- **Payments** are not implemented. Plans are assigned manually in the admin; `subscriptions.source` and the Stripe id columns are ready for a future integration.

More: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/design/design-system.md`](docs/design/design-system.md), [`docs/research/mistral.md`](docs/research/mistral.md), [`docs/DEVELOPMENT_LOG.md`](docs/DEVELOPMENT_LOG.md).

## Security notes

- Sessions: random 256-bit tokens, stored hashed (SHA-256), httpOnly + SameSite=Lax cookies (`Secure` in production).
- CSRF: Origin check on every state-changing route handler; server actions use Next's origin check.
- Rate limits: in-process sliding windows (swap for Redis before running multiple instances). Set `TRUST_PROXY=true` only behind a proxy that sets `X-Forwarded-For`.
- Security headers: `X-Frame-Options`, `frame-ancestors 'none'`, `nosniff`, referrer policy, permissions policy, HSTS in production.
- Secrets live in `.env` (gitignored). Never commit it.

## Licences

Fonts: Archivo (SIL OFL, via Google Fonts) and Commit Mono (SIL OFL, `src/fonts/CommitMono-OFL.txt`). Icons: Phosphor (MIT).
