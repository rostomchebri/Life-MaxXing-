# Implementation Roadmap — Life MaxXing

**Status:** Living roadmap (updated 2026-11-17)  
**Basis:** `PROJECT_PLAN.md`, current repository state, and QA findings in `docs/QA_REPORT.md`.

## Phase 1 — Database & Runtime Integration (in progress → API runtime verified)
**Goal:** Run and verify the full stack against a real PostgreSQL database.
- [x] Inspect Prisma schema/migrations, env examples, and runtime prerequisites
- [x] Prepare local `apps/api/.env` and `apps/web/.env` (not committed) and identify DB provisioning options
- [x] Identify safest local PostgreSQL setup paths (Docker container / Homebrew / approved managed dev DB)
- [x] Provision local PostgreSQL instance and confirm connectivity (Docker `postgres:16` container `life-maxxing-pg` on `localhost:5433` to avoid conflict with existing `5432`)
- [x] Run `prisma:generate`, apply migrations (`migrate deploy`), run seed
- [x] Start API + web and verify `/health` (`{ok:true}`) and frontend connectivity (web `200`)
- [x] Execute real API runtime smoke tests (no mocks): register/login/logout/session persistence; CRUD+updates for Wealth, Fitness, Habits, Goals, Travel; dashboard aggregation summaries — **all PASS** (`SMOKE_ALL_PASS`)
- [x] Record evidence in `docs/QA_REPORT.md`
- [x] Browser/UI-click E2E verification (Playwright) against running stack — **8 passed (34.9s)** on 2026-11-17

## Phase 2 — Integration & UX Completion (in progress)
**Goal:** Close functional gaps in existing vertical slices.
- [x] User-visible mutation error notifications (global React Query mutation error toasts) and baseline API error surfacing
- [x] User-visible success notifications for key create/delete/check-in/milestone/toggle actions across Wealth, Fitness, Habits, Goals, Travel and auth flows
- [x] Edit/update UI flows for PATCH-supported entities: Wealth (accounts/snapshots/transactions/holdings), Fitness (exercises/workouts/body-metrics), Habits (habit), Goals (goal), Travel (trips/planned trips). **Not applicable (no PATCH API):** Travel country visits, Fitness workout sets.
- [x] Baseline inline/form validation, loading/success/error feedback, duplicate-submit prevention, and cancel/reset behavior on edit flows (field-level UX can be further refined)
- [x] Dashboard top metrics aligned with live Wealth/Habits/Goals summary APIs (simple life-score heuristic; deeper calibration pending)
- [x] Loading/empty/error/retry states present across module pages/widgets (baseline)
- [ ] Ensure query invalidation/refresh consistency and feedback for all remaining interactive elements/edge cases
- [x] Verify interactive behavior in-browser with Playwright across auth, all five modules, dashboard, and responsive layouts

## Phase 3 — Automated Testing (in progress)
**Goal:** Reliable, executable test coverage against real integrations.
- [x] Dedicated test database configuration and workflow documented (`apps/api/.env.test.example`, `docs/TESTING.md`), with test-DB guard/reset helpers (never production data)
- [x] DB-backed API integration tests (Vitest + Fastify inject + real Prisma/Postgres): auth, CSRF, validation/duplicates/invalid creds, and CRUD/PATCH/invalid IDs/unauthorized/isolation/persistence for Wealth, Fitness, Habits, Goals, Travel — final `pnpm test` passed **17 API tests + 5 shared tests** on `life_maxxing_test`
- [x] Playwright E2E foundation and full suite documented (real app + dedicated test DB, no mocked API): config, eight specs for auth + CRUD/edit in all 5 modules + dashboard + responsive checks, failure artifacts, scripts
- [x] Playwright E2E executed with recorded results — **8 passed (34.9s)** with raw log, HTML report, screenshots/video, and error context under `docs/evidence/`
- [x] Evidence of passing runs for full suite including E2E: `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm lint`, and `pnpm test:e2e` all passed

## Phase 4 — Security & Performance Hardening (in progress)
- [x] Basic in-memory auth rate limiting for `/api/v1/auth/login` and `/api/v1/auth/register` (20 attempts / 10 min per IP+action, `429 RATE_LIMITED`)
- [x] Centralized, consistent API error handling for validation/app errors without leaking stack traces/raw DB errors/internals to clients; server-side logging for 5xx
- [ ] Strengthen to production/distributed-ready rate limiting and broader endpoint protections
- [ ] Review session cookie security/expiration/invalidation and CSRF/CORS posture in depth
- [x] Baseline user scoping/ownership checks in module routes (including Wealth `accountId` ownership validation fix)
- [x] Automated authorization/isolation checks in integration tests for key resources across modules (expand matrix as needed)
- [ ] Input validation/error leakage review completion across all boundaries
- [x] DB index/query-pattern review documented; existing schema indexes align with key filters/sorts (no speculative indexes added)
- [ ] Consistent server-side pagination/limits on high-cardinality list endpoints (as needed) with evidence
- [ ] Document decisions and residual risks in `docs/TECHNICAL_DECISIONS.md` / `docs/QA_REPORT.md` / `docs/SECURITY_AND_PERFORMANCE.md`

## Phase 5 — Product Depth
- **Wealth:** net worth history, allocation charts, income/expense analytics, financial milestones
- **Fitness:** strength progression, PRs, workout history, body metric history
- **Habits:** improved streak calculations, weekly/monthly analytics, consistency visualizations
- **Goals:** milestones UX depth, linking goals to live module progress, automatic progress calculations
- **Travel:** timeline/history UX, photo uploads with proper storage abstraction

## Phase 6 — Polish & Deployment Preparation
- [ ] Optimistic updates with rollback, responsive/a11y/reduced-motion polish, consistent skeletons
- [ ] Performance optimization and production build verification
- [ ] Storybook coverage completion
- [ ] CI pipeline and deployment documentation (no deploy without approval)

## Current blockers / dependencies
- **Verification status:** Browser/UI E2E and the DB-backed integration suite are established and passing; no Milestone 3.1 verification blocker remains. Significant Phase 2–6 product, hardening, and polish work remains outside this milestone.
- **Approval gates:** no destructive DB operations without explicit approval; no paid infrastructure without approval; no deployment without approval.

## Execution log (high level)
- **2026-11-16 (earlier):** Repo/DB environment inspected; local env files prepared; planning/decision docs created; Wealth `accountId` ownership validation and dashboard live stats fixed; shared schema tests added.
- **2026-11-16 (continuation):** Provisioned local Docker Postgres `life-maxxing-pg` on `localhost:5433`, ran `prisma:generate`, `migrate deploy`, and seed; started API/web and verified `/health` + web `200`; executed real API smoke tests (auth, all 5 modules CRUD/updates/summaries, dashboard aggregation summaries) with **all PASS (`SMOKE_ALL_PASS`)**. Added `ToastProvider` + global mutation error toasts and per-action success toasts across modules/auth, and basic in-memory auth rate limiting on login/register. Re-verified `lint`, `typecheck`, API/web builds, and `test` all passing. Dev servers stopped after verification; DB container remains running.

## Execution log update (Milestone 3.1, 2026-11-16 continuation)
- **API testability & quality:** refactored bootstrap to `apps/api/src/build-app.ts` (exported `buildApp`) with `server.ts` entrypoint; fixed error-handler encapsulation/registration and hardened Zod validation detection to return consistent 400 responses without leaking internals.
- **Dedicated test DB & integration tests:** provisioned/migrated `life_maxxing_test` (local Postgres), added `apps/api/.env.test.example` and test helpers (`env`, `helpers`, guarded `resetTestDb`), and implemented DB-backed integration suite covering auth/CSRF/validation and CRUD/PATCH/invalid IDs/unauthorized/isolation/persistence for all 5 modules. **Verified:** `pnpm --filter @life-maxxing/api build` PASS, `pnpm --filter @life-maxxing/api test` **PASS (8 tests)**.
- **UX:** completed edit/update dialogs for remaining Fitness PATCH-supported entities (exercises/workouts/body-metrics) reusing existing patterns/components; web/API typechecks and builds passing.
- **Playwright:** added `@playwright/test`, `playwright.config.ts`, `e2e/*` specs (auth + create/edit flows for Wealth/Fitness/Habits/Goals/Travel + dashboard checks), scripts, and docs. **Not executed in that session**; superseded by the final 2026-11-17 run below.
- **Docs:** added/updated `docs/TESTING.md`, `docs/SECURITY_AND_PERFORMANCE.md`, README, DB setup, QA report, roadmap, and technical decisions with evidence-based status.

## Execution log final (Milestone 3.1, 2026-11-17)
- **Real browser verification:** installed Playwright Chromium Headless Shell; reset dedicated `life_maxxing_test`; started real API and web servers against it; expanded/fixed eight E2E specs and ran `PLAYWRIGHT_BASE_URL="http://localhost:5173" pnpm test:e2e` → **8 passed (34.9s)**.
- **Coverage:** auth/register/logout/validation, full CRUD/edit in Wealth/Fitness/Habits/Goals/Travel, habit check-ins, workout sets, goal milestones, success toasts, empty states, dashboard loading skeletons and live metrics, mobile bottom nav/no horizontal overflow, and desktop sidebar. No mocked API responses.
- **Fixes driven by the run:** associated auth labels (`htmlFor`/`id`), corrected stale selectors/placeholders, scoped duplicate text to rows/dialogs, and added prefill-value waits before exercising edit validation.
- **Regression suite:** `pnpm typecheck`, `pnpm build`, `pnpm test` (API 17/17, shared 5/5), and `pnpm lint` all passed.
- **Evidence:** `docs/evidence/E2E_EXECUTION.md`, `docs/evidence/e2e/*`, and `playwright-report/index.html`. **Recommendation:** close Milestone 3.1 officially; remaining hardening/product/polish items are follow-ups outside the milestone.
