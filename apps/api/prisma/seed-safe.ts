import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const DEMO_EMAIL = "demo@lifemaxxing.local";
const DEMO_PASSWORD = "DemoPass123!";

const checking = {
  id: "seed-checking",
  name: "Primary Checking",
  type: "cash",
  currency: "USD",
  balance: "8500.00",
};

const brokerage = {
  id: "seed-brokerage",
  name: "Brokerage",
  type: "investment",
  currency: "USD",
  balance: "42000.00",
};

async function main() {
  const existingUser = await prisma.user.findUnique({ where: { email: DEMO_EMAIL }, select: { id: true } });
  if (existingUser) {
    console.warn(`Seed skipped: demo user already exists (${DEMO_EMAIL}). Existing data was not modified.`);
    return;
  }

  const passwordHash = await argon2.hash(DEMO_PASSWORD);
  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      name: "Demo User",
      passwordHash,
      // Seed accounts are trusted demo data; mark them verified so they can
      // sign in without an email round trip.
      emailVerifiedAt: new Date(),
    },
  });

  for (const account of [checking, brokerage]) {
    await prisma.account.create({ data: { ...account, userId: user.id } });
  }

  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  await prisma.transaction.createMany({
    data: [
      {
        userId: user.id,
        accountId: checking.id,
        date: thisMonth,
        amount: "6500.00",
        currency: "USD",
        category: "Salary",
        description: "Monthly salary",
        type: "income",
      },
      {
        userId: user.id,
        accountId: checking.id,
        date: new Date(now.getFullYear(), now.getMonth(), 5),
        amount: "1800.00",
        currency: "USD",
        category: "Rent",
        description: "Apartment rent",
        type: "expense",
      },
      {
        userId: user.id,
        accountId: checking.id,
        date: new Date(now.getFullYear(), now.getMonth(), 10),
        amount: "420.00",
        currency: "USD",
        category: "Food",
        description: "Groceries & dining",
        type: "expense",
      },
    ],
  });

  await prisma.netWorthSnapshot.createMany({
    data: [0, 1, 2, 3].map((i) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (3 - i), 1);
      const amount = 112000 + i * 4200;
      return { userId: user.id, date, amount: amount.toFixed(2), currency: "USD" };
    }),
  });

  console.warn("Seed complete for a fresh database. Demo credentials:", {
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
