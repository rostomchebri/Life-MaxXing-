# Testing

## Test database (dedicated, never production)

- Provision a **separate** PostgreSQL database for tests (example: `life_maxxing_test`).
- Use `apps/api/.env.test.example` as the template for test environment values.
- **Never** point test runs at production or shared development databases. API integration helpers refuse to reset a database whose URL does not contain `test`.
- Do not run destructive reset commands against production.

### Local provisioning (example)

```bash
# create dedicated test DB (adjust host/port/user as needed)
createdb life_maxxing_test

# apply migrations to the test DB
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public" \
  pnpm --filter @life-maxxing/api exec prisma migrate deploy
```

## API integration tests (Vitest, DB-backed)

- Location: `apps/api/src/test/`
- Harness: `buildApp()` + Fastify inject, real Prisma/Postgres (no API mocks)
- DB reset: `resetTestDb()` truncates test data between tests (test-DB guard enforced)

Run:

```bash
# API tests read TEST_DATABASE_URL; Prisma CLI commands read DATABASE_URL.
TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public" \
  pnpm --filter @life-maxxing/api test
```

API integration test files are configured to run serially (`apps/api/vitest.config.ts`)
because they share a dedicated test database and reset it between tests.

Coverage (current): auth register/login/logout/session/CSRF enforcement, email verification (success, wrong code, expiry, attempt limit, resend cooldown/anti-enumeration, concurrent verification), validation and duplicate/invalid credential cases; Wealth/Fitness/Habits/Goals/Travel CRUD flows, PATCH updates where supported, validation, invalid/missing IDs, unauthorized access, and cross-user isolation (User A cannot read/update/delete User B data).

Email delivery is always mocked in API tests via `apps/api/src/test/mailbox.ts`. The suite never contacts Resend and never sends real email. `email.test.ts` additionally exercises the real Resend Node SDK request/response handling against a mocked transport/client, including success, provider rejection, network failure, and missing-key cases.

## Playwright E2E (real app + dedicated test DB)

### Setup

```bash
pnpm install
pnpm test:e2e:install   # installs Chromium browser
```

### Environment

- Start PostgreSQL and ensure `life_maxxing_test` is migrated. Playwright's
  `global-setup.ts` runs `prisma migrate deploy` and clears the test database
  before the suite; `global-teardown.ts` clears it again afterwards.
- Start the local Resend stand-in (separate terminal). This exercises the real
  Resend SDK path without sending real email; codes are written to
  `test-results/resend-mailbox.json` for Playwright to read:

```bash
pnpm --filter @life-maxxing/api exec tsx "$PWD/e2e/mock-resend.ts"
```

- Start API against the **test database** and point email at the mock (separate
  terminal):

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public" \
SESSION_SECRET="test-session-secret-change-me-123456" \
WEB_ORIGIN="http://localhost:5173" \
APP_URL="http://localhost:5173" \
PORT=3000 NODE_ENV=test \
RESEND_API_KEY="re_test_key" \
RESEND_BASE_URL="http://127.0.0.1:4010" \
EMAIL_FROM="onboarding@resend.dev" \
  pnpm --filter @life-maxxing/api dev
```

- Start web app pointing to API (separate terminal):

```bash
VITE_API_URL="http://localhost:3000" \
  pnpm --filter @life-maxxing/web exec vite --host 0.0.0.0 --port 5173
```

- Optionally clear test DB data before runs (tests create unique users, but a clean DB avoids conflicts):

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public" \
  pnpm --filter @life-maxxing/api exec prisma migrate reset --force --skip-seed
```
(Use reset **only** on the dedicated test DB.)

### Run

```bash
PLAYWRIGHT_BASE_URL="http://localhost:5173" \
E2E_API_URL="http://localhost:3000" \
AUDIT_API_URL="http://localhost:3000" \
TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public" \
  pnpm test:e2e
```

Playwright verifies accounts through the UI by reading the newest 6-digit code
from the mock mailbox. `e2e/email-verification.spec.ts` also uses the dedicated
test DB helpers in `e2e/db.ts` to expire a code or clear the resend cooldown.

Artifacts on failure: screenshots, videos, and traces in `test-results/` and HTML report in `playwright-report/` (configured via `playwright.config.ts`). A clean passing run leaves `test-results/.last-run.json` and regenerates `playwright-report/index.html`.

### Implemented specs

- `e2e/auth.spec.ts` — register, verify, inline validation, sign out, and sign in
- `e2e/auth-regression.spec.ts` — lifecycle, guards, logout invalidation, invalid/duplicate credentials, CSRF, and cross-user isolation
- `e2e/email-verification.spec.ts` — no session before verification, unverified login block, wrong/expired codes, and resend after cooldown
- `e2e/wealth.spec.ts` — account create, edit, validation, delete, empty state, and success toast
- `e2e/fitness.spec.ts` — exercise/workout CRUD, set logging, custom validation, empty states, and toasts
- `e2e/habits.spec.ts` — habit create, check-in, edit validation, delete, empty state, and toast
- `e2e/goals.spec.ts` — goal CRUD, milestone add, edit validation, empty state, and toasts
- `e2e/travel.spec.ts` — trip/visit/planned-trip CRUD, custom validation, empty states, and toasts
- `e2e/dashboard.spec.ts` — loading skeletons, metric values, and live updates after module activity
- `e2e/responsive.spec.ts` — mobile bottom navigation, no horizontal overflow, and desktop sidebar

Tests run against the real local app and API with a dedicated test database (no mocked API replacements). The dashboard loading test delays only the real `/api/v1/*/summary` responses with `route.continue()`; it does not change payloads.

### Verified result

The original baseline run on 2026-11-17 completed with **8 passed (34.9s)**. Full evidence, commands, regression results, fixed failures, and artifact locations are recorded in `docs/evidence/E2E_EXECUTION.md`; the raw log is `docs/evidence/e2e/playwright-final-pass.log`.

### Email verification run (2026-12-05)

Re-run after adding mandatory email verification, against the dedicated test DB,
the local mock Resend server, and real Vite/Fastify processes:

```text
24 passed (55.8s)
```

This includes the four new `email-verification.spec.ts` journeys plus the updated
auth and regression specs. API Vitest: **45 passed**. Shared: **5 passed**.
Web: **13 passed**. `pnpm typecheck`, `pnpm lint`, and `pnpm build` also passed.
No real email was sent.
