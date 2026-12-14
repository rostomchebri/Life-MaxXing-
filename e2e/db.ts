import { PrismaClient } from "@prisma/client";

const DEFAULT_TEST_DATABASE_URL =
  "postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public";

export function getTestDatabaseUrl(): string {
  return process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;
}

export function assertDedicatedTestDatabase(value: string): void {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("TEST_DATABASE_URL must be a valid PostgreSQL connection URL");
  }

  const localHost = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (!localHost || !/test/i.test(url.pathname)) {
    throw new Error("Refusing to use a database that is not a local, explicitly named test database");
  }
}

/**
 * Move the last-sent time into the past so the server's per-address resend
 * cooldown no longer suppresses the next request.
 */
export async function clearVerificationCooldown(email: string): Promise<void> {
  const databaseUrl = getTestDatabaseUrl();
  assertDedicatedTestDatabase(databaseUrl);

  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  try {
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true },
    });
    if (!user) throw new Error(`No user exists for ${email}`);

    await prisma.emailVerification.updateMany({
      where: { userId: user.id },
      data: { lastSentAt: new Date(Date.now() - 5 * 60 * 1000) },
    });
  } finally {
    await prisma.$disconnect();
  }
}

/** Force the pending verification code for `email` to be expired. */
export async function expireVerificationCode(email: string): Promise<void> {
  const databaseUrl = getTestDatabaseUrl();
  assertDedicatedTestDatabase(databaseUrl);

  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  try {
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true },
    });
    if (!user) throw new Error(`No user exists for ${email}`);

    const updated = await prisma.emailVerification.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    if (updated.count === 0) throw new Error(`No pending verification code for ${email}`);
  } finally {
    await prisma.$disconnect();
  }
}

export async function cleanTestDatabase(): Promise<void> {
  const databaseUrl = getTestDatabaseUrl();
  assertDedicatedTestDatabase(databaseUrl);

  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  try {
    // Delete child rows before parents. This only ever runs against the guarded
    // dedicated test database; it never touches development or production data.
    await prisma.habitLog.deleteMany();
    await prisma.milestone.deleteMany();
    await prisma.workoutSet.deleteMany();
    await prisma.countryVisit.deleteMany();
    await prisma.transaction.deleteMany();
    await prisma.holding.deleteMany();
    await prisma.netWorthSnapshot.deleteMany();
    await prisma.account.deleteMany();
    await prisma.bodyMetric.deleteMany();
    await prisma.workout.deleteMany();
    await prisma.exercise.deleteMany();
    await prisma.trip.deleteMany();
    await prisma.plannedTrip.deleteMany();
    await prisma.habit.deleteMany();
    await prisma.goal.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  } finally {
    await prisma.$disconnect();
  }
}
