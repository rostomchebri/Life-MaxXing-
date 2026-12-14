import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@lifemaxxing.local";
  const passwordHash = await argon2.hash("DemoPass123!");

  const user = await prisma.user.upsert({
    where: { email },
    update: { name: "Demo User", passwordHash },
    create: { email, name: "Demo User", passwordHash },
  });

  const checking = await prisma.account.upsert({
    where: { id: "seed-checking" },
    update: {},
    create: {
      id: "seed-checking",
      userId: user.id,
      name: "Primary Checking",
      type: "cash",
      currency: "USD",
      balance: "8500.00",
    },
  });

  await prisma.account.upsert({
    where: { id: "seed-brokerage" },
    update: {},
    create: {
      id: "seed-brokerage",
      userId: user.id,
      name: "Brokerage",
      type: "investment",
      currency: "USD",
      balance: "42000.00",
    },
  });

  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  await prisma.transaction.deleteMany({ where: { userId: user.id } });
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

  await prisma.netWorthSnapshot.deleteMany({ where: { userId: user.id } });
  await prisma.netWorthSnapshot.createMany({
    data: [0, 1, 2, 3].map((i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (3 - i), 1);
      const amount = 112000 + i * 4200;
      return { userId: user.id, date: d, amount: amount.toFixed(2), currency: "USD" };
    }),
  });

  console.warn("Seed complete:", { email, password: "DemoPass123!" });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
