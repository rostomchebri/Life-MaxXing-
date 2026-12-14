# Life MaxXing — Architecture

**Status:** Architect complete; Phases 0–3 foundations in place; Phase 4 module vertical slices in progress (Wealth, Fitness, Habits, Goals, Travel web+API slices implemented; depth/polish ongoing)  
**Date:** 2026-11-16  
**Repository:** `/Users/macbook/Desktop/Life MaxXing`

## 1. Audit summary (mandatory first step)

### 1.1 Repository inspection
- **Implementation/source code:** None (greenfield; no application runtime, no packages/apps scaffolded yet).
- **`package.json` / workspace configs:** Not present.
- **Frontend/backend implementation:** Not present.
- **Dependencies installed:** None.
- **Components/pages/database schema/API endpoints (implemented):** None.
- **Existing good implementations to preserve:** None — safe to establish foundations per plan.
- **Specification artifacts now in repo (added during audit):**
  - `README.md` (copied from `/Users/macbook/Desktop/README.md`)
  - `PROJECT_PLAN.md` (copied from `/Users/macbook/Desktop/PROJECT_PLAN.md`)
  - `docs/ARCHITECTURE.md` (this document)

### 1.2 `PROJECT_PLAN.md` status
- **Status:** **Present** (`PROJECT_PLAN.md`). Read in full and used as the source of truth for target architecture and phasing.
- **Note from plan:** "This plan is a proposal. Adapt it to the existing codebase before implementing." Current codebase is empty, so the plan is adopted as the baseline target with explicit adaptation points recorded below.

### 1.3 Comparison: existing implementation vs. `PROJECT_PLAN.md`
| Area | Existing (repo) | Target per `PROJECT_PLAN.md` / `README.md` | Gap / action |
|---|---|---|---|
| Monorepo & tooling | None | pnpm workspaces, TS, ESLint, Prettier, CI | Create in Phase 0 |
| Web app | None | React, TypeScript, Vite, React Router, TanStack Query, Tailwind | Scaffold `apps/web` in Phase 0/3 |
| API | None | Node.js, Fastify, TypeScript, Zod | Scaffold `apps/api` in Phase 2 |
| Database | None | PostgreSQL + Prisma (`apps/api/prisma/schema.prisma`), migrations, seed | Set up in Phase 2 |
| Auth | None | httpOnly cookie sessions, argon2, CSRF on mutations | Implement in Phase 2 |
| Shared packages | None | `packages/ui`, `packages/shared`, `packages/config` | Create across Phases 0–2 |
| Design system/tokens | None | `tokens.css` / Tailwind preset, "Modern Estate" palette & type | Phase 0/1 |
| App shell/dashboard | None | Sidebar (desktop), bottom tabs (mobile), module registry, dashboard widgets | Phase 3 |
| Modules | None | Wealth, Fitness, Habits, Goals, Travel (self-contained web+api modules) | Phase 4 |
| Quality/UX polish | None | Vitest, Playwright, Storybook, skeletons, optimistic updates, a11y, deploy | Phases 1/5 |

## 2. Product understanding

Life MaxXing is a **personal operating system** for managing and improving five life dimensions, presented as a premium personal command center:

- **Wealth:** net worth progression, income and expenses, allocation/investments, financial milestones
- **Fitness:** workouts, exercises/sets, strength progression, personal records, body metrics
- **Travel:** countries visited, trips, timeline/history, planned destinations (photo upload noted in plan)
- **Habits:** daily check-ins/routines, streaks, weekly consistency
- **Goals:** objectives, milestones, completion, optionally linked to live progress from other modules

**Creative direction — "The Modern Estate":** quiet luxury, dark editorial aesthetics, performance precision (financial-terminal clarity). Dashboard surfaces life score, net worth, fitness, habits, goals, and upcoming travel at a glance.

## 3. Current architecture (updated)

Monorepo scaffold and vertical slices are implemented (web, API, shared packages, Prisma schema/migrations). Local PostgreSQL runtime integration is verified by DB-backed API tests, and real-browser E2E now passes 8/8 against the dedicated test database. Frontend includes protected shell/dashboard, functional module pages with CRUD/edit flows, loading/empty/error/retry states, toast feedback, and responsive navigation. Remaining gaps: security/performance hardening depth and Phase 5/6 product/polish features. The target architecture below follows `PROJECT_PLAN.md` and `README.md`.

## 4. Target architecture (per plan)

### 4.1 High-level approach
- **Monorepo:** pnpm workspaces keeping web, API, and shared code in sync.
- **Separated web and API apps:** `apps/web` (Vite SPA/client app with React Router) and `apps/api` (Fastify server) sharing contracts via `packages/shared`.
- **TypeScript end-to-end:** strict configuration, shared Zod schemas/types between web and API.
- **Module system for extensibility:** each life dimension is a self-contained module on both sides, registered centrally so adding a new dimension (e.g. Sleep, Reading, Relationships) requires minimal/no changes to existing code.
- **Design-system-first:** tokens and `packages/ui` primitives establish the "Modern Estate" language before feature-heavy screens.

### 4.2 Technology stack (adopted from plan)
| Layer | Choice | Notes |
|---|---|---|
| Monorepo | pnpm workspaces | `pnpm-workspace.yaml`, `apps/*`, `packages/*` |
| Frontend | React, TypeScript, Vite | Fast dev loop/builds |
| Routing & data | React Router, TanStack Query | Caching, optimistic updates, reduce loading flicker |
| Styling | Tailwind driven by CSS variable tokens | Palette/tokens centralized (e.g. `tokens.css`) |
| Components | Radix primitives wrapped in own UI kit (`packages/ui`) | Accessible, fully restyled to brand |
| Charts | visx or Recharts, themed once | Match brand; choose in Phase 1 based on needs |
| Motion | Framer Motion, used sparingly | Only in response to user actions; respect reduced motion |
| Forms | React Hook Form + Zod | Schemas shared with API |
| Backend | Node.js, Fastify, TypeScript | Validation-friendly, performant |
| Database | PostgreSQL + Prisma | Relational model for finance/workouts/history |
| Auth | httpOnly cookie sessions, argon2 | No tokens in localStorage; CSRF protection on mutations |
| Quality | Vitest, Playwright, ESLint, Prettier, Storybook | Unit/e2e, linting/formatting, living design system |

### 4.3 Key runtime topology (dev target per README)
- Web: `http://localhost:5173`
- API: `http://localhost:3000`
- API env: `DATABASE_URL`, `SESSION_SECRET`, `WEB_ORIGIN` (e.g. `http://localhost:5173`)

## 5. Folder structure (target per plan, expandable)

```text
life-maxxing/                  # workspace root (current repo root)
├─ apps/
│  ├─ web/
│  │  └─ src/
│  │     ├─ app/               # providers, router, layout shell
│  │     ├─ modules/           # one folder per life dimension
│  │     │  ├─ wealth/         # pages, components, hooks, api, widgets
│  │     │  ├─ fitness/
│  │     │  ├─ travel/
│  │     │  ├─ habits/
│  │     │  ├─ goals/
│  │     │  └─ index.ts        # module registry
│  │     ├─ dashboard/         # assembles widgets from all modules
│  │     ├─ lib/               # api client, formatters, utils
│  │     └─ styles/            # tokens.css, global.css
│  └─ api/
│     ├─ prisma/
│     │  └─ schema.prisma
│     └─ src/
│        ├─ modules/           # mirrors the web modules
│        │  └─ wealth/         # routes, service, schema
│        ├─ plugins/           # auth, db, error handling
│        └─ server.ts
├─ packages/
│  ├─ ui/                      # design system (Button, Card, Stat, Chart, Sheet...)
│  ├─ shared/                  # Zod schemas and types used by web and api
│  └─ config/                  # eslint, tsconfig, tailwind preset
├─ docs/
│  └─ ARCHITECTURE.md
├─ README.md
├─ PROJECT_PLAN.md
├─ pnpm-workspace.yaml
└─ (root tooling configs: package.json, tsconfig base, .editorconfig, etc.)
```

**Adaptation note:** exact file placement may be refined during scaffolding (e.g. where env example lives), but the separation of concerns and module boundaries above are the guiding structure.

## 6. Database architecture

### 6.1 Principles
- PostgreSQL with Prisma as the schema/migration/seed workflow (`apps/api/prisma`).
- User-scoped relational data; enforce ownership in service/query layer.
- Migrations are the only schema change mechanism; include seed data for development (per README).
- Timestamps/indexes/cursor-friendly keys added per access patterns during implementation.

### 6.2 Initial data model (first pass per plan)
- **User:** profile and preferences.
- **Wealth:** `Account`, `NetWorthSnapshot`, `Transaction`, `Holding`.
- **Fitness:** `Workout`, `WorkoutSet`, `Exercise`, `BodyMetric`.
- **Travel:** `Trip`, `CountryVisit`, `PlannedTrip`.
- **Habits:** `Habit`, `HabitLog`.
- **Goals:** `Goal`, `Milestone`, optional link to a module for live progress.

Detailed fields, relations, constraints, and indexes to be specified in Phase 2 schema design/migrations aligned with module requirements.

## 7. API conventions (per plan)

- **Base path:** REST under `/api/v1/<module>`.
- **Validation:** validate every request with shared Zod schemas (`packages/shared`).
- **Error shape:** `{ error: { code, message, fields? } }` (consistent across endpoints).
- **Auth:** httpOnly session cookie; **CSRF protection on mutations**.
- **Pagination:** cursor-based pagination on list endpoints.
- **Architecture within API:** module folders mirror web modules (routes, service, schema) plus cross-cutting plugins (auth, db, error handling).

## 8. Authentication strategy (per plan)

- **Mechanism:** server-managed sessions stored/validated securely with **httpOnly cookies** (not localStorage tokens).
- **Password hashing:** **argon2**.
- **Flows (Phase 2 scope):** register, login, session, logout.
- **Security:** CSRF protection on state-changing requests; strict user scoping/authorization on all data access; validate `SESSION_SECRET` and other env vars; restrict CORS/origin via `WEB_ORIGIN`.
- **Rate limiting (baseline):** in-memory per-IP+action limiting on login/register (20 attempts / 10 min, `429 RATE_LIMITED`) implemented for dev hardening; production-grade/distributed limiting remains a follow-up.

## 9. Frontend architecture

- **Shell:** providers, router, layout shell in `apps/web/src/app/`; **sidebar on desktop, bottom tab bar on mobile**.
- **Navigation & composition:** module registry (`apps/web/src/modules/index.ts`) drives routes/nav/widgets; dashboard (`apps/web/src/dashboard/`) assembles widgets from all modules.
- **Data layer:** centralized API client in `apps/web/src/lib/`; TanStack Query for caching, background refresh, optimistic updates.
- **Feedback:** `ToastProvider` with global mutation error toasts (React Query `MutationCache`) and per-action success toasts in key module/auth flows; inline loading/empty/error/retry states in module pages/widgets.
- **Forms:** React Hook Form + Zod planned/shared schemas available; current module forms use controlled inputs with basic validation and API error surfacing.
- **UI system:** `packages/ui` built on Radix primitives, styled via tokens/Tailwind preset; charts themed once (visx or Recharts) — deeper charting pending.
- **UX standards (plan):** no spinners (skeletons matching layouts), instant feedback with rollback on failure, quiet motion (200–250ms ease-out, hover/user-action only, respect `prefers-reduced-motion`), calm data (animate charts in once, tabular mono figures), fast capture (Cmd+K / mobile quick-add) as a cross-cutting feature to plan for, visible focus and keyboard navigation.

## 10. Module system

Each life dimension is a self-contained module on both sides:

- **Web module (`apps/web/src/modules/<name>/`):** exports routes, navigation entry, and dashboard widgets (plus pages/components/hooks/api as needed).
- **API module (`apps/api/src/modules/<name>/`):** exports router/routes, service, schema.
- **Shared:** Zod schemas/types in `packages/shared`.
- **Registry contract (conceptual, per plan):** `modules` array and per-module definition including `id`, `label`, `accent`, `routes`, `navItem`, `widgets`; UI kit reads `accent` so modules get category styling automatically.

**New module checklist (from plan):**
1. Create `apps/web/src/modules/<name>/` with routes, widgets, and exported module definition.
2. Create `apps/api/src/modules/<name>/` with routes, service, schema.
3. Add shared Zod schemas in `packages/shared`.
4. Add Prisma models and run a migration.
5. Register module in web registry and API server.

## 11. Design tokens & visual rules (per plan)

### 11.1 Core tokens
| Token | Value | Use |
|---|---:|---|
| `--estate` | `#171714` | Main background |
| `--walnut` | `#24241F` | Cards and surfaces |
| `--limestone` | `#D8CEBB` | Secondary light elements |
| `--ivory` | `#F1EDE4` | Primary text |
| `--olive` | `#72745B` | Growth, subtle accents |
| `--brass` | `#B59A6A` | Premium accent, Wealth |
| `--sage` | `#8B9B7B` | Fitness |
| `--blue` | `#8396A8` | Travel |
| `--terracotta` | `#B77B61` | Habits |
| `--champagne` | `#D8C49D` | Goals |
| `--line` | `#38382F` | 1px borders |

### 11.2 Typography, shape, depth, motion
- **Type:** Playfair Display (headlines), Inter (interface), JetBrains Mono (all figures/tabular numbers).
- **Shape:** 10px card radius, 8px spacing base, 16px grid gutters, 22px card padding.
- **Depth:** tonal differences and borders, **no shadows**.
- **Motion:** 200–250ms ease-out, on hover and user action only.

### 11.3 Rules
1. Same background and surface colors in every section.
2. Category colors only on dots, icons, charts, and progress.
3. Brass is an accent, never a fill.

## 12. Important technical decisions

1. **Plan as baseline:** adopt `PROJECT_PLAN.md`/`README.md` stack and structure (pnpm monorepo, Vite+React web, Fastify API, Prisma/Postgres, shared packages) because the repo is empty.
2. **No blind replacement:** if implementation deviates later, document rationale in this file (and/or ADRs) and preserve working choices.
3. **Phased, session-aware execution:** do not implement the entire application in one operation; proceed by Architect → Infrastructure/Foundation → Frontend/Backend foundations → Feature modules → QA per directive and plan phases.
4. **Module registry over ad-hoc wiring:** new life dimensions should plug in via registry/contracts to keep the system extensible.
5. **Shared contracts:** Zod schemas and types in `packages/shared` are the boundary contract between web and API.
6. **Security & correctness foundations early:** strict TypeScript, env validation, centralized error handling, CSRF-protected session auth, migrations, and tests are prerequisites—not afterthoughts.
7. **"Modern Estate" encoded in tokens:** all styling flows from tokens/UI kit; no one-off colors/fonts.

## 13. Open questions / adaptation points

- **Chart library:** visx vs Recharts — choose in Phase 1 based on theming/needs (plan allows either).
- **Exact Prisma schema details:** field-level design, relations, constraints, and indexes to be finalized in Phase 2 from module requirements.
- **Quick-add (Cmd+K / mobile FAB):** included in UX standards; scope/placement to be planned in shell/dashboard or cross-cutting feature work.
- **Photo upload (Travel):** mentioned in Phase 4 tasks; storage strategy (local/dev vs object storage) TBD.
- **Deployment target/CI specifics:** not fully specified in plan; define during Phase 0/5 (hosting, DB provider, migrations in CI/CD).
- **Auth details:** session storage mechanism (DB-backed sessions vs signed/encrypted cookies) and CSRF implementation approach to be chosen concretely in Phase 2 within plan constraints.
- **"Life score" calculation:** dashboard feature listed; formula/inputs to be defined when dashboard/module data contracts are clearer.

## 14. Phase 0 foundation status (initialized in repo)

Completed scaffolding (skeletons/placeholders, not full feature implementation):
1. **Workspace/root tooling:** `pnpm-workspace.yaml`, root `package.json` scripts (`dev/build/test/lint/format/typecheck`), `.gitignore`, `.prettier*`, root + per-package `eslint.config.mjs`.
2. **Apps/packages scaffolded:** `apps/web`, `apps/api`, `packages/ui`, `packages/shared`, `packages/config` with strict TypeScript baselines (`packages/config/tsconfig/*`) and initial `package.json`/`tsconfig.json` manifests.
3. **Lint/format/CI skeleton:** Prettier config, ESLint flat config base in `packages/config/eslint`, GitHub Actions workflow at `.github/workflows/ci.yml` (install/lint/typecheck/test/build).
4. **Tokens/Tailwind foundations:** `apps/web/src/styles/tokens.css` (Modern Estate tokens, shape/motion vars, reduced-motion baseline), `apps/web/src/styles/global.css`, Tailwind + PostCSS setup, shared preset in `packages/config/tailwind/preset.cjs`.
5. **API env/migration placeholders:** `apps/api/.env.example`, runtime env validation in `apps/api/src/env.ts`, minimal Fastify server (`apps/api/src/server.ts`), Prisma schema/seed placeholders (`apps/api/prisma/schema.prisma`, `apps/api/prisma/seed.ts`), plugin/module registry stubs.

**Progress update (current session):**
- Dependencies installed and lockfile updated; scaffold fixes applied so `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `@life-maxxing/web` build pass.
- pnpm build-script handling configured for this environment (`.npmrc` + workspace `onlyBuiltDependencies`; initial install may require `pnpm install --no-frozen-lockfile --dangerously-allow-all-builds` in pnpm v11 where approve-builds blocks scripts).
- Web foundation enhanced with font loading (Playfair/Inter/JetBrains Mono), token-based global styles, and a foundation preview screen.
- `packages/ui` primitives implemented/exported: `Button`, `Card`, `Badge`, `Stat`, `Input`, `Progress`, `Skeleton`, `Tabs`, `Dialog`, `Sheet`, `Toast` (Radix-based where applicable: tabs/dialog/progress). Web preview updated to showcase inputs, progress, skeletons, and tabs.
- **Phase 2 foundations in progress:**
  - `packages/shared`: common/auth Zod schemas, API success/error types, and Wealth schemas (`createAccountSchema`, `createTransactionSchema`, `createNetWorthSnapshotSchema`, `createHoldingSchema`).
  - `apps/api/prisma/schema.prisma`: first-pass models for `User`, `Session`, and all module entities (Wealth/Fitness/Travel/Habits/Goals); Prisma client generated.
  - **DB/migrations/seed setup (env-ready artifacts):** initial SQL migration (`prisma/migrations/20261116000000_init/`), `migration_lock.toml`, seed script (`prisma/seed.ts`) with demo user + sample wealth data, and `docs/DB_SETUP.md`.
  - API core scaffolding: env validation, Prisma/error helpers, Fastify plugins (error handler, Prisma shutdown hook), module registry under `/api/v1`.
  - CSRF baseline: `lm_csrf` cookie issuance + `x-csrf-token` validation for `/api` mutations; `GET /api/v1/auth/csrf`.
  - Auth module (`/api/v1/auth`): `csrf`, `register`, `login`, `session`, `logout` with Zod validation, argon2 hashing, DB-backed hashed session tokens, httpOnly session cookie.
  - Module APIs (vertical slices): **Wealth** (accounts/snapshots/transactions/holdings), **Fitness** (exercises/workouts/sets/body-metrics), **Habits** (habits/logs/check-ins), **Goals** (goals/milestones), and **Travel** (trips/country visits/planned trips) with ownership checks and Zod validation.
- **Phase 3 app shell / module web integration:**
  - Web routing/data/auth wiring: React Router, TanStack Query provider, auth context + API client (`credentials: include`, CSRF header handling), `VITE_API_URL` support.
  - Auth UI: login/register pages.
  - Protected app shell: responsive sidebar (desktop) / bottom tab nav (mobile), dashboard route, module registry-driven routes for all modules.
  - Wealth, Fitness, Habits, Goals, and Travel modules have API hooks, functional pages/forms/lists/delete (and milestone/check-in toggles where applicable), summary-driven dashboard widgets, and basic loading/empty/error states. Travel photo upload remains TODO.

**Verified in Milestone 3.1 (2026-11-17):** migrations/seed against local Postgres, DB-backed API integration tests (17/17 API + 5/5 shared), real-browser Playwright E2E (8/8), CRUD/edit flows across all five modules, dashboard loading skeletons and live metrics, validation/toasts/empty states, and responsive layouts. Evidence: `docs/evidence/E2E_EXECUTION.md`.

**Not yet done (subsequent phases/sessions):** CI/lockfile hardening for reproducible installs, full auth/CSRF/session hardening and edge cases, complete design system (themed charts, Storybook stories/states, component polish), deeper module completeness (richer analytics/charts/allocation/history/PRs, Goals↔module linking, Travel timeline/photo upload), optimistic updates and consistent loading/empty/error states across all flows, quick-add (Cmd+K/FAB), accessibility/responsive/reduced-motion polish, and deployment setup.

*Update this document as decisions are finalized and implementation progresses (treat as living architecture during phased delivery).*