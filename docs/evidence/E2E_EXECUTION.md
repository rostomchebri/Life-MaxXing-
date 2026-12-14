# Milestone 3.1 browser verification evidence

Date: 2026-11-17

## Runtime under test

- Web: `http://localhost:5173` (Vite, real React app)
- API: `http://localhost:3000` (Fastify, real API)
- Database: dedicated `life_maxxing_test` on local Docker Postgres `localhost:5433`
- Browser: Playwright Chromium Headless Shell `159.0.8154.6` (`playwright chromium-headless-shell v1255`)
- No API mocks or response stubs were used for E2E flows. The only route handler used delays the real `/api/v1/*/summary` responses so dashboard loading skeletons can be observed; it calls `route.continue()` and does not alter payloads.

## Commands executed

```bash
# reset dedicated test DB
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public" \
  pnpm --filter @life-maxxing/api exec prisma migrate reset --force --skip-seed

# API (background)
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public" \
SESSION_SECRET="test-session-secret-change-me-123456" \
WEB_ORIGIN="http://localhost:5173" PORT=3000 NODE_ENV=test \
  pnpm --filter @life-maxxing/api dev

# Web (background)
pnpm --filter @life-maxxing/web exec vite --host 0.0.0.0 --port 5173

# E2E
PLAYWRIGHT_BASE_URL="http://localhost:5173" pnpm test:e2e

# Regression checks
pnpm typecheck
pnpm build
pnpm test
pnpm lint
```

## E2E result

`8 passed (34.9s)`:

1. `auth.spec.ts` — register, native/inline validation, sign out, sign in
2. `dashboard.spec.ts` — loading skeletons, metric values, live updates after Wealth/Goals/Habits activity
3. `fitness.spec.ts` — exercise/workout CRUD, set logging, custom validation, success toasts
4. `goals.spec.ts` — goal CRUD, milestone add, custom validation, success toasts
5. `habits.spec.ts` — habit CRUD, check-in, custom validation, success toasts
6. `responsive.spec.ts` — mobile bottom nav, no horizontal overflow, desktop sidebar
7. `travel.spec.ts` — trip/visit/planned-trip CRUD, custom validation, success toasts
8. `wealth.spec.ts` — account CRUD, custom validation, success toasts

Raw final log: `docs/evidence/e2e/playwright-final-pass.log`.
HTML report: `playwright-report/index.html`.

## Other checks

- `pnpm typecheck` — passed (5 workspace projects): `typecheck-final.log`
- `pnpm build` — passed (shared, ui, api, web): `build-final.log`
- `pnpm test` — passed: API 17/17, shared 5/5, ui/web no tests: `test-final.log`
- `pnpm lint` — passed: `lint-final.log`

## Failures found and fixed during real-browser iteration

- Missing Chromium Headless Shell binary was installed with `pnpm test:e2e:install`.
- Auth labels were not associated with inputs, so `getByLabel` could not resolve them; labels now use `htmlFor`/`id`.
- Initial selectors used outdated placeholders/button text (e.g. `Account name`, `Create goal`, `Sign out`); specs now match the actual UI.
- Several strict-mode violations came from duplicate visible text (allocation label + row label, select option + row label, create/edit placeholder collisions); specs now scope to rows/dialogs or use `.first()`/`{ exact: true }`.
- Edit-dialog validation was raced by React's prefill effect; tests now wait for the prefilled value before clearing a field, so custom validation is exercised deterministically.
- Wealth row text appears in both allocation chart and accounts list; assertions now scope correctly.

Representative failure artifacts preserved from the iteration:

- `docs/evidence/e2e/habit-validation-failure-error-context.md`
- `docs/evidence/e2e/habit-validation-failure-screenshot.png`
- `docs/evidence/e2e/habit-validation-failure-video.webm`

Playwright was configured to keep screenshots, videos, and traces on failure in `test-results/`. The final passing run produced no failure artifacts; `test-results/.last-run.json` and `playwright-report/index.html` are the final run outputs.

## Safety

All work used the local dedicated test database only. No deployment was performed, no production data was accessed, and no paid infrastructure was introduced.
