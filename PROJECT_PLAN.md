# Life MaxXing: Technical Plan

A personal operating system for wealth, fitness, travel, habits and goals.
Creative direction: **The Modern Estate** (quiet luxury, dark editorial, performance precision).

> This plan is a proposal. Adapt it to the existing codebase before implementing.

---

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| Monorepo | pnpm workspaces | Web, API and shared code stay in sync |
| Frontend | React, TypeScript, Vite | Fast dev loop, simple builds |
| Routing and data | React Router, TanStack Query | Caching, optimistic updates, no loading flicker |
| Styling | Tailwind driven by CSS variable tokens | The palette lives in one file |
| Components | Radix primitives wrapped in an own UI kit | Accessible dialogs, menus, tabs, fully restyled |
| Charts | visx or Recharts, themed once | Charts that match the brand |
| Motion | Framer Motion, used sparingly | Only responds to user actions |
| Forms | React Hook Form and Zod | One schema shared with the API |
| Backend | Node.js, Fastify (or Express), TypeScript | Fast, built-in validation |
| Database | PostgreSQL with Prisma | Relational data suits finance and workouts |
| Auth | httpOnly cookie sessions, argon2 | Safer than tokens in localStorage |
| Quality | Vitest, Playwright, ESLint, Prettier, Storybook | Tests and a living design system |

---

## 2. Folder structure

```
life-maxxing/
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
│     ├─ prisma/schema.prisma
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
└─ pnpm-workspace.yaml
```

---

## 3. Extensibility: the module system

Each life dimension is a self-contained module on both sides.

- A **web module** exports its routes, navigation entry and dashboard widgets.
- An **API module** exports its router.
- The app reads a registry, so adding a feature (Sleep, Reading, Relationships) means creating one folder on each side and registering it. No existing code changes.

```ts
// apps/web/src/modules/index.ts
export const modules = [wealth, fitness, travel, habits, goals];

// each module:
// { id, label, accent, routes, navItem, widgets }
```

The `accent` field is the category color. The UI kit reads it, so a new module gets its own accent automatically.

### Adding a new module (checklist)
1. Create `apps/web/src/modules/<name>/` with routes, widgets and an `index.ts` that exports the module definition.
2. Create `apps/api/src/modules/<name>/` with routes, service and schema.
3. Add shared Zod schemas in `packages/shared`.
4. Add Prisma models and run a migration.
5. Register the module in the web registry and the API server.

---

## 4. Design tokens

| Token | Value | Use |
|---|---|---|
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

**Type:** Playfair Display (headlines), Inter (interface), JetBrains Mono (all figures).
**Shape:** 10px card radius, 8px spacing base, 16px grid gutters, 22px card padding.
**Depth:** tonal differences and borders, no shadows.
**Motion:** 200 to 250ms ease-out, on hover and user action only.

Rules:
1. Same background and surface colors in every section.
2. Category colors only on dots, icons, charts and progress.
3. Brass is an accent, never a fill.

---

## 5. Data model (first pass)

- **User:** profile and preferences.
- **Wealth:** Account, NetWorthSnapshot, Transaction, Holding.
- **Fitness:** Workout, WorkoutSet, Exercise, BodyMetric.
- **Travel:** Trip, CountryVisit, PlannedTrip.
- **Habits:** Habit, HabitLog.
- **Goals:** Goal, Milestone, optional link to a module for live progress.

---

## 6. API conventions

- REST under `/api/v1/<module>`.
- Validate every request with the shared Zod schema.
- Consistent error shape: `{ error: { code, message, fields? } }`.
- Auth via httpOnly session cookie, CSRF protection on mutations.
- Pagination by cursor on list endpoints.

---

## 7. Tasks

### Phase 0: Foundation
- [ ] Set up monorepo, TypeScript, lint, formatting, CI
- [ ] Define design tokens in `tokens.css`
- [ ] Load Playfair, Inter and the mono face; build the Tailwind preset

### Phase 1: Design system (`packages/ui`)
- [ ] Card, Button, Stat (mono number), Badge, Tabs, Sheet, Dialog, Input, Progress, Skeleton, Toast
- [ ] Themed chart components: area, bar, ring, sparkline
- [ ] Storybook stories with hover, focus and empty states

### Phase 2: API core
- [ ] Auth: register, login, session, logout
- [ ] Prisma schema, migrations, seed data
- [ ] Error handling and Zod validation with shared schemas

### Phase 3: App shell and dashboard
- [ ] Sidebar on desktop, bottom tab bar on mobile
- [ ] Module registry and widget grid
- [ ] Dashboard: life score, net worth, fitness, habits, goals, travel

### Phase 4: Modules, one at a time
- [ ] Wealth: snapshots, income and expenses, allocation, milestones
- [ ] Fitness: log workouts, strength charts, personal records, body weight
- [ ] Habits: daily check-ins, streaks, weekly view
- [ ] Goals: milestones, linked progress
- [ ] Travel: countries, trips, timeline, photo upload

### Phase 5: Polish and ship
- [ ] Skeleton loading, optimistic updates, empty and error states
- [ ] Responsive pass, keyboard navigation, reduced-motion support
- [x] Playwright tests for core flows
- [ ] Deploy

---

## 8. UX standards

- **No spinners.** Skeletons match each layout; TanStack Query keeps previous data visible while refreshing.
- **Instant feedback.** Ticking a habit or logging a set updates immediately, then syncs. Failures roll back with a clear toast.
- **Quiet motion.** Nothing animates by itself. Respect `prefers-reduced-motion`.
- **Fast capture.** A quick-add command (Cmd+K on desktop, floating button on mobile) for logging a workout, expense or habit from anywhere.
- **Calm data.** Charts animate in once. Numbers use tabular mono figures so they do not jump.
- **Accessibility.** Visible focus, keyboard navigation, sufficient contrast on the dark palette.

---

## 9. Definition of done (per feature)

- [ ] Works on mobile, tablet and desktop
- [ ] Loading, empty and error states designed
- [ ] Uses tokens and UI kit components only (no one-off colors)
- [ ] Inputs validated with the shared schema
- [ ] Unit tests for logic, one end-to-end test for the main flow
- [ ] Keyboard accessible

---

## Milestone 3.1 execution status (final evidence-based, 2026-11-17)

**Completed (verified):**
- API refactor for testability: `apps/api/src/build-app.ts` (`buildApp`) + `server.ts` listener.
- Validation/error handling hardening: centralized handler registered at app root, Zod validation mapped to clear 400 responses, no stack traces/raw DB errors leaked to clients.
- Dedicated test DB workflow: `life_maxxing_test` provisioned/migrated on local Postgres, `apps/api/.env.test.example`, guarded reset/helpers in `apps/api/src/test/*`.
- DB-backed integration tests: `pnpm test` passed with API **17/17** and shared **5/5**, covering auth/CSRF/validation plus CRUD/PATCH, invalid IDs, unauthorized access, cross-user isolation, and persistence across modules.
- UX stabilization: edit/update flows completed for Wealth, Fitness (exercises/workouts/body metrics), Habits, Goals, and Travel, with prefill, validation, loading/success feedback, and cancel/reset behavior.
- Auth form labels are now programmatically associated with their inputs (`htmlFor`/`id`), fixing accessible-name lookup and keyboard/screen-reader clarity.
- Playwright suite expanded and executed for real: `PLAYWRIGHT_BASE_URL="http://localhost:5173" pnpm test:e2e` → **8 passed (34.9s)** in Chromium Headless Shell against the real web app, real API, and `life_maxxing_test`. No API mocks or response stubs were used.
- Browser coverage includes auth and logout; full CRUD/edit flows in Wealth, Fitness, Habits, Goals, and Travel; check-in/set/milestone flows; native and custom validation; success toasts; empty states; dashboard skeletons and live metric updates; mobile bottom navigation, no horizontal overflow, and desktop sidebar.
- Regression checks all passed: `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm lint`.
- Evidence captured in `docs/evidence/E2E_EXECUTION.md`, raw logs/screenshots/video under `docs/evidence/e2e/`, and HTML report at `playwright-report/index.html`.
- Documentation updated: `README.md`, `docs/DB_SETUP.md`, `docs/TESTING.md`, `docs/SECURITY_AND_PERFORMANCE.md`, `docs/QA_REPORT.md`, `docs/IMPLEMENTATION_ROADMAP.md`, `docs/TECHNICAL_DECISIONS.md`, plus the new evidence report.

**Final Definition of Done review for Milestone 3.1:**
- [x] API, validation, error handling, and auth session/CSRF behavior verified
- [x] Dedicated test database used; integration suite passing
- [x] All five modules verified through real browser CRUD/edit flows
- [x] Dashboard loading skeletons and live metrics verified
- [x] Form validation, success toasts, and empty states verified
- [x] Responsive mobile and desktop layouts verified
- [x] Typecheck, build, unit/integration tests, and lint all passing
- [x] Evidence preserved and reproducible commands documented
- [x] No deployment, production data access, or paid infrastructure introduced

**Deferred / not claimed (non-blocking for Milestone 3.1):**
- Deployment and production rollout remain out of scope.
- Integration suite is meaningful but not exhaustive for every endpoint/boundary; consistent server-side pagination, production-grade distributed rate limiting, and further session hardening remain follow-up work.
- Travel country-visit and Fitness workout-set PATCH flows are not claimed because the API does not support those PATCH endpoints; create/delete and set logging were verified where supported.

**Recommendation:** **Close Milestone 3.1 officially.** Every in-scope Definition of Done item has passed, real-browser verification is complete, and the remaining items are documented follow-ups outside the milestone scope.
