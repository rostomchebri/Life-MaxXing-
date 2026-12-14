# Life MaxXing

**Your life, measured.**

A personal operating system for building wealth, strength, experience and discipline in one place. Track and visualize Wealth, Fitness, Travel, Habits and Goals together instead of across five separate apps.

Creative direction: **The Modern Estate**. Quiet luxury, dark editorial layout and the precision of a financial terminal.

## Features

- **Dashboard:** life score, net worth, fitness, habits, goals and upcoming travel at a glance
- **Wealth:** net worth progression, income and expenses, allocation, milestones
- **Fitness:** workouts, strength progression, personal records, body metrics
- **Travel:** countries visited, trips, timeline, planned destinations
- **Habits:** daily check-ins, streaks, weekly consistency
- **Goals:** milestones and completion, linked to live progress from other modules

## Tech stack

- **Web:** React, TypeScript, Vite, React Router, TanStack Query, Tailwind
- **API:** Node.js, Fastify, TypeScript, Zod
- **Database:** PostgreSQL with Prisma
- **Tooling:** pnpm workspaces, Vitest, Playwright, Storybook, ESLint, Prettier

See [PROJECT_PLAN.md](./PROJECT_PLAN.md) for the full architecture, data model and task list.

## Project structure

```
apps/
  web/        React application
  api/        Node.js API and Prisma schema
packages/
  ui/         Design system components
  shared/     Zod schemas and types shared by web and api
  config/     ESLint, TypeScript and Tailwind presets
docs/         Design and architecture notes
```

## Getting started

**Requirements:** Node.js 20+, pnpm 11+, PostgreSQL 15+

```bash
# install dependencies
pnpm install

# copy environment variables and edit them
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# apply migrations (and optionally seed demo data)
pnpm --filter @life-maxxing/api prisma migrate deploy
pnpm --filter @life-maxxing/api prisma:seed

# run web and api together
pnpm dev
```

The web app runs on `http://localhost:5173` and the API on `http://localhost:3000`.

### Environment variables

**`apps/api/.env`**

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | Long random string for signing session cookies (>= 16 chars) |
| `WEB_ORIGIN` | Allowed web origin, e.g. `http://localhost:5173` |
| `APP_URL` | Public web URL used in email links (default `http://localhost:5173`) |
| `PORT` | API port (default `3000`) |
| `RESEND_API_KEY` | Resend API key for transactional email. **Required for registration**; without it registration returns a configuration error. |
| `EMAIL_FROM` | Sender address, e.g. `Life Maxxing <hello@yourdomain.com>` (default `onboarding@resend.dev`) |
| `RESEND_BASE_URL` | Optional Resend API base URL for a local mock/proxy. Leave blank outside automated tests. |

#### Transactional email (Resend)

1. Sign up at [resend.com](https://resend.com) and create an API key.
2. Set `RESEND_API_KEY` in `apps/api/.env` (do not commit real keys).
3. For local testing keep `EMAIL_FROM=onboarding@resend.dev`. Resend's test
   sender only delivers to the email address on your own Resend account, so use
   that address when testing locally.
4. Before production, verify your sending domain in Resend (add the SPF/DKIM
   DNS records) and set `EMAIL_FROM` to an address on that domain.
5. Set `APP_URL` to your public web URL so verification links point to the
   correct environment.

Registration creates the account only when the verification email can be
delivered. New accounts must enter the 6-digit code from that email before a
session is created:

- Codes expire after 15 minutes and are stored only as an HMAC-SHA256 hash.
- A code allows at most 5 incorrect attempts.
- Resending is available after a 60-second cooldown. The resend endpoint always
  returns the same generic response, so it cannot be used to discover accounts.
- Existing pre-verification accounts were backfilled as verified by the
  `20261205000000_email_verification` migration so they are not locked out.

Send a one-off test email through the same service the app uses:

```bash
pnpm --filter @life-maxxing/api email:test -- you@example.com
```

After an address is verified, a welcome email is sent on a best-effort basis.

**`apps/web/.env`**

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL, e.g. `http://localhost:3000` |

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Run web and API in development |
| `pnpm build` | Build all apps and packages |
| `pnpm test` | Run workspace tests (Vitest) |
| `pnpm lint` | Lint |
| `pnpm typecheck` | Type-check all packages/apps |
| `pnpm test:e2e:install` | Install Playwright Chromium browser |
| `pnpm test:e2e` | Run Playwright end-to-end tests (requires running app + test DB) |

## Testing

- **Integration tests:** DB-backed Vitest tests in `apps/api/src/test/` using a dedicated test database (`apps/api/.env.test.example`). See [docs/TESTING.md](./docs/TESTING.md).
- **E2E:** Playwright specs in `e2e/` run against a real local app and dedicated test DB (no mocked API). See [docs/TESTING.md](./docs/TESTING.md).
- **Security/performance notes:** See [docs/SECURITY_AND_PERFORMANCE.md](./docs/SECURITY_AND_PERFORMANCE.md).

## Design system

All styling comes from tokens in `apps/web/src/styles/tokens.css`.

| Role | Color |
|---|---|
| Background (Estate Black) | `#171714` |
| Surfaces (Dark Walnut) | `#24241F` |
| Text (Ivory) | `#F1EDE4` |
| Secondary (Limestone) | `#D8CEBB` |
| Growth (Heritage Olive) | `#72745B` |
| Accent (Muted Brass) | `#B59A6A` |

Category accents: Wealth brass `#B59A6A`, Fitness sage `#8B9B7B`, Travel dusty blue `#8396A8`, Habits terracotta `#B77B61`, Goals champagne `#D8C49D`.

Typography: Playfair Display for headlines, Inter for the interface, JetBrains Mono for numbers.

Rules: use the same surfaces everywhere, keep category colors to small details, avoid shadows, keep brass as an accent.

## Adding a new feature module

Every life dimension is a self-contained module.

1. Create `apps/web/src/modules/<name>/` and export its routes, nav item, accent and widgets.
2. Create `apps/api/src/modules/<name>/` with routes, service and schema.
3. Add shared schemas in `packages/shared`.
4. Add Prisma models and run a migration.
5. Register the module in the web registry and the API server.

The new module receives its accent color, navigation entry and dashboard slot automatically.

## Contributing

- Use tokens and UI kit components only. No one-off colors or fonts.
- Design loading, empty and error states for every feature.
- Validate all input with the shared Zod schemas.
- Keep motion subtle, and respect `prefers-reduced-motion`.
- Add tests for logic and one end-to-end test for each main flow.

## Roadmap

- [ ] Foundation, tokens and design system
- [ ] API core and authentication
- [ ] App shell and dashboard
- [ ] Wealth, Fitness, Habits, Goals, Travel modules
- [ ] Polish, accessibility, deployment
- [ ] Future modules: Sleep, Reading, Relationships

## License

Private project. All rights reserved.
