# Technical Decisions — Life MaxXing

**Status:** Living document  
**Last updated:** 2026-11-17

## 1. Core stack and architecture
- **Monorepo:** pnpm workspaces (`apps/web`, `apps/api`, `packages/ui|shared|config`) per `PROJECT_PLAN.md` to keep contracts and tooling in sync.
- **Frontend:** React + TypeScript + Vite + React Router + TanStack Query + Tailwind tokens ("Modern Estate"). Radix primitives wrapped in `packages/ui`.
- **Backend:** Node.js + Fastify + TypeScript, REST under `/api/v1/<module>`, Zod validation with shared schemas in `packages/shared`.
- **Database:** PostgreSQL + Prisma (`apps/api/prisma/schema.prisma`, migrations in `apps/api/prisma/migrations`).
- **Auth:** DB-backed hashed session tokens in httpOnly `lm_session` cookie, argon2 password hashing, CSRF double-submit (`lm_csrf` cookie + `x-csrf-token` header) for `/api/*` mutations.

## 2. Module system
- Each life dimension (Wealth, Fitness, Habits, Goals, Travel) implemented as paired web/API modules registered centrally (`apps/web/src/modules/index.ts`, `apps/api/src/modules/index.ts`) for extensibility.

## 3. Environment & runtime (Phase 1 inspection)
- **Local env files:** `apps/api/.env` and `apps/web/.env` prepared from examples for local development (not committed).
- **PostgreSQL (2026-11-16):** Docker daemon became reachable; host port `5432` was already occupied by unrelated container `ledgerflow-postgres`. To avoid interference, a dedicated container **`life-maxxing-pg`** (`postgres:16`) was created on **`localhost:5433`** with DB `life_maxxing` (`postgres/postgres`). `apps/api/.env` `DATABASE_URL` set to `postgresql://postgres:postgres@localhost:5433/life_maxxing?schema=public`.
- **Migrations/seed:** `prisma migrate deploy` applied `20261116000000_init` successfully; `prisma:seed` completed (demo `demo@lifemaxxing.local` / `DemoPass123!`).
- **Runtime verification (API, real DB, no mocks):** API and web dev servers started; `GET /health` returned `{ok:true}` and web served `200`. Node-based HTTP smoke script against running API verified: CSRF, register/login/logout/session persistence, and CRUD+updates+summaries for Wealth, Fitness, Habits, Goals, Travel, plus dashboard aggregation summary endpoints (**all PASS**, `SMOKE_ALL_PASS`). Browser-driven UI clicks/Playwright were subsequently executed on 2026-11-17: **8/8 E2E specs passed** against real web/API + `life_maxxing_test` (see `docs/evidence/E2E_EXECUTION.md`).
- **Safest local DB options (record):** isolated Docker container on non-conflicting port (used), Homebrew `postgresql@16`, or approved managed dev DB (e.g. Neon) if local setup unavailable. No paid infra introduced.

## 4. Quality & testing direction
- Static checks: lint/typecheck/build and Vitest workspace tests.
- Shared schema tests added (`packages/shared/src/schemas/schemas.test.ts`) to validate contracts without DB.
- Real API runtime smoke verification against local PostgreSQL executed previously (auth + all module CRUD/updates/summaries + dashboard aggregation summaries).
- **DB-backed API integration tests established:** dedicated `life_maxxing_test`, `buildApp` test harness, guarded reset, and Vitest suite in `apps/api/src/test/*` — final verification passed **17 API tests plus 5 shared tests** (auth/CSRF/validation + Wealth/Fitness/Habits/Goals/Travel CRUD, PATCH where supported, invalid IDs, unauthorized, cross-user isolation/persistence).
- **Playwright E2E executed and passing:** config and eight specs in `e2e/` covering auth, all five module CRUD/edit flows, dashboard, and responsive layouts against real local web/API + `life_maxxing_test` (no mocked API). Installed Chromium Headless Shell and ran `PLAYWRIGHT_BASE_URL="http://localhost:5173" pnpm test:e2e` → **8 passed (34.9s)** on 2026-11-17. Evidence: `docs/evidence/E2E_EXECUTION.md`; raw log: `docs/evidence/e2e/playwright-final-pass.log`.

## 5. Security decisions (current baseline)
- Passwords hashed with argon2; sessions stored as token hashes with expiry.
- CSRF protection on mutating `/api/*` requests; CORS restricted to `WEB_ORIGIN` with credentials.
- User data isolation enforced by scoping queries/mutations to authenticated user (and validating owned references where applicable; Wealth `accountId` ownership check).
- **Auth rate limiting (baseline):** in-memory per-IP+action limiter on `/api/v1/auth/login` and `/register` (20 attempts / 10 min, `429 RATE_LIMITED`); not distributed.
- **Error handling:** centralized handler registered at app root returns consistent validation/app errors and prevents leaking stack traces, DB strings, paths, or secrets to clients (5xx logged server-side). Validation detection hardened for Zod error shapes.
- **Client feedback:** global mutation error toasts and per-action success toasts; edit UIs added for PATCH-supported entities with basic validation/loading states.
- **Performance:** schema/query-pattern review performed; existing indexes cover key user/date access patterns. No speculative indexes added; pagination/limits recommended as data grows.
- **Open items:** production-grade/distributed rate limiting and broader protections, deeper session cookie/transport/lifecycle review, expanded automated isolation matrix, and consistent pagination. Browser/E2E execution evidence is complete and preserved; keep the suite green as the UI changes.

## 6. Open decisions / follow-ups
- **Test DB strategy:** local dedicated `life_maxxing_test` used successfully; keep CI/prod isolation strict.
- **Completed:** Playwright E2E and browser verification were executed with evidence on 2026-11-17 (8/8 passed; label association, selector, and edit-prefill issues fixed). Keep the suite green as new UI lands.
- Finalize deployment/CI specifics, charting library choices, storage abstraction for travel photos, and Goals↔module live progress linking.
- Continue product analytics/history depth and UX polish (field-level validation, responsive/a11y/reduced-motion, Storybook).
- Record significant deviations/ADRs here as implementation progresses. See `docs/SECURITY_AND_PERFORMANCE.md` and `docs/TESTING.md`.
