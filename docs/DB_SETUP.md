# Database Setup (Local Development)

Life MaxXing uses **PostgreSQL + Prisma** (`apps/api`).

## Prerequisites
- PostgreSQL 15+ running locally (or accessible remote instance)
- Node.js 20+ and pnpm installed
- Dependencies installed: `pnpm install` (from repo root)

## 1. Configure environment
```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Edit `apps/api/.env`:
- `DATABASE_URL` — PostgreSQL connection string
- `SESSION_SECRET` — long random secret (>= 16 chars)
- `WEB_ORIGIN` — web app origin (default `http://localhost:5173`)
- `PORT` — API port (default `3000`)

Example local DB URL:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/life_maxxing?schema=public"
```

## 2. Create database (if needed)
```bash
createdb life_maxxing
# or via psql:
# psql -c 'CREATE DATABASE life_maxxing;'
```

## 3. Apply migrations
From repo root:
```bash
pnpm --filter @life-maxxing/api prisma migrate deploy
# For local development iteration:
# pnpm --filter @life-maxxing/api prisma migrate dev
```

An initial migration is included at `apps/api/prisma/migrations/20261116000000_init/`.

## 4. Generate Prisma client (if needed)
```bash
pnpm --filter @life-maxxing/api prisma:generate
```

## 5. Seed demo data (optional)
```bash
pnpm --filter @life-maxxing/api prisma:seed
```
Seeds a demo user and sample wealth data:
- Email: `demo@lifemaxxing.local`
- Password: `DemoPass123!`

## 6. Dedicated test database (required for integration/E2E)
- Create a separate database (example: `life_maxxing_test`) and **never** use production data.
- Template: `apps/api/.env.test.example`
- Apply migrations to the test DB before running tests:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public" \
  pnpm --filter @life-maxxing/api exec prisma migrate deploy
```

See [docs/TESTING.md](./TESTING.md) for integration test and Playwright instructions.

## 7. Run apps
```bash
pnpm dev
```
- Web: `http://localhost:5173`
- API: `http://localhost:3000` (`/health`)

## Notes
- If pnpm blocks dependency build scripts in your environment, approve required builds or use an appropriate install policy for your environment.
- Prisma engine downloads may require network access during install/generate in some environments.
- Do not commit real `.env` files or secrets. Use `apps/api/.env.test.example` for test configuration templates.
