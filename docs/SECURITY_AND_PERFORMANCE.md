# Security and Performance Notes

## Security hardening (Phase 4 review)

### Input validation and error handling
- **Problem:** Invalid inputs must be rejected consistently without leaking internals; Zod validation errors were not always surfaced as 400 due to module-instance/serialization edge cases.
- **Solution:** Centralized error handling (`apps/api/src/plugins/error-handler.ts`, registered at app root in `build-app.ts`) detects Zod/Zod-like validation failures (including serialized issue payloads) and returns `400 { error: { code: "VALIDATION_ERROR", message, fields } }`. `AppError` maps known application errors; unknown errors return generic 500 without stack traces/raw DB details to clients.
- **Why:** Consistent, user-friendly client errors while preserving server-side diagnostics (`app.log.error` on 5xx).
- **Alternatives:** Per-route try/catch or Fastify schema validation; rejected to keep shared Zod schemas and existing route style.
- **Remaining risks:** Not all endpoints have uniform error code catalogs beyond validation/app errors; file upload flows are not implemented (no upload-specific hardening yet).

### Authentication, sessions, CSRF, and authorization
- **Problem:** Protect state-changing requests and ensure resource ownership.
- **Solution:** httpOnly session cookie (`lm_session`) with argon2-hashed passwords and DB-backed sessions; CSRF double-submit (`lm_csrf` cookie + `x-csrf-token` header) enforced for non-safe `/api/*` requests; routes require session and scope queries/mutations by `userId` (ownership checks on read/update/delete). Basic in-memory rate limiting added for login/register/verify/resend (`429 RATE_LIMITED`). Registration creates **no session**: a 6-digit CSPRNG code is emailed via Resend, stored only as an HMAC-SHA256 hash (peppered with `SESSION_SECRET` and scoped to the user), expires after 15 minutes, allows 5 attempts, and is replaced on resend after a 60-second cooldown. Login and session lookup reject unverified accounts; resend always returns a generic `202` to prevent account enumeration. Existing users were backfilled as verified by the email-verification migration.
- **Why:** Defense-in-depth for browser-based auth; prevents unverified account takeover, code brute force, and cross-user access at the query layer.
- **Alternatives:** Token-in-storage auth (rejected), distributed rate limiting/Redis (deferred; no paid infra), plain hashed codes (rejected because a 6-digit space is offline-brute-forceable without a pepper).
- **Remaining risks:** In-memory rate limiting and resend cooldowns are per-process and reset on restart (acceptable for current single-instance/dev scope); session rotation/advanced anomaly detection not implemented; MFA not implemented; registration is unavailable until `RESEND_API_KEY` is configured.

### Sensitive data and logging
- **Problem:** Avoid leaking secrets/connection strings/stack traces/paths to users or logs.
- **Solution:** No stack traces or raw Prisma/DB errors returned to clients; 5xx logged server-side only. No secrets committed (env files gitignored; `.env.test.example` provided). No `console.*` in API source.
- **Remaining risks:** Logger configuration should be reviewed before production deployment; ensure reverse proxies do not expose internal headers.

## Database & query performance (review)

### Observed patterns and indexes
- **Problem:** Dashboard/module reads frequently filter by `userId` and order by date; missing indexes can degrade as data grows.
- **Solution:** Reviewed `apps/api/prisma/schema.prisma` and route query patterns. Existing indexes already cover key access patterns: `Session(userId, expiresAt)`, `Account(userId)`, `NetWorthSnapshot(userId,date)`, `Transaction(userId,date)`, `Holding(userId)`, `Workout(userId,date)`, `Exercise(userId)`, `WorkoutSet(workoutId,exerciseId)`, `BodyMetric(userId,date,type)`, `Trip(userId,startDate)`, `CountryVisit(userId,country)`, `PlannedTrip(userId,startDate)`, `Habit(userId,active)`, `HabitLog(habitId,date)`, `Goal(userId,status)`, `Milestone(goalId,sortOrder)`.
- **Why:** Aligns with actual filters/sorts/joins used by module routes and summaries without speculative indexing.
- **Alternatives:** Additional composite indexes (e.g. transaction by user+type/date for filtered reports) — not added without measured need.
- **Remaining risks:** No load/perf benchmarks captured in this milestone.

### Pagination, aggregates, and query shape
- **Problem:** Large datasets should not be fully loaded into memory; dashboard aggregates should be efficient.
- **Solution:** Summaries use counts/filtered queries/aggregations where applicable (e.g. counts and selective finds). Several list endpoints return ordered collections appropriate for current UI scale.
- **Why:** Avoid unnecessary over-fetching for summary cards.
- **Alternatives:** Cursor/offset pagination on all list endpoints — not universally implemented in this pass to avoid breaking existing UI contracts.
- **Remaining risks:** Some list endpoints (transactions, metrics, logs, etc.) may benefit from explicit server-side pagination/limits as data grows; recommend adding consistent pagination parameters and UI support in a follow-up with contract updates and tests.
