import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  createAccountSchema,
  createHoldingSchema,
  createNetWorthSnapshotSchema,
  createTransactionSchema,
  updateAccountSchema,
  updateHoldingSchema,
  updateNetWorthSnapshotSchema,
  updateTransactionSchema,
} from "@life-maxxing/shared";
import { requireSessionUser } from "../../lib/auth.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

function toNum(v: unknown): number {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v);
  if (typeof v === "object" && v !== null && "toString" in v) {
    return Number((v as { toString(): string }).toString());
  }
  return Number(v);
}

const idParams = z.object({ id: z.string().min(1) });

async function assertOwnedAccount(userId: string, accountId: string | null | undefined) {
  if (accountId == null) return;
  const account = await prisma.account.findFirst({ where: { id: accountId, userId } });
  if (!account) throw new AppError(404, "NOT_FOUND", "Account not found");
}

export async function wealthRoutes(app: FastifyInstance) {
  app.addHook("preHandler", async (request) => {
    await requireSessionUser(request);
  });

  app.get("/summary", async (request) => {
    const user = await requireSessionUser(request);
    const latest = await prisma.netWorthSnapshot.findFirst({
      where: { userId: user.id },
      orderBy: { date: "desc" },
    });
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const txs = await prisma.transaction.findMany({
      where: { userId: user.id, date: { gte: start } },
      select: { amount: true, type: true },
    });
    let income = 0;
    let expenses = 0;
    for (const t of txs) {
      const amt = toNum(t.amount);
      if (t.type === "income") income += amt;
      if (t.type === "expense") expenses += amt;
    }
    return {
      data: {
        netWorth: latest ? toNum(latest.amount) : null,
        netWorthDate: latest?.date ?? null,
        currency: latest?.currency ?? "USD",
        income,
        expenses,
      },
    };
  });

  // Accounts
  app.get("/accounts", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.account.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    return { data: items.map((a) => ({ ...a, balance: toNum(a.balance) })) };
  });

  app.post("/accounts", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createAccountSchema.parse(request.body);
    const item = await prisma.account.create({
      data: {
        userId: user.id,
        name: input.name,
        type: input.type,
        currency: input.currency.toUpperCase(),
        balance: input.balance,
      },
    });
    return reply.status(201).send({ data: { ...item, balance: toNum(item.balance) } });
  });

  app.patch("/accounts/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateAccountSchema.parse(request.body);
    const existing = await prisma.account.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Account not found");
    const item = await prisma.account.update({
      where: { id },
      data: {
        ...(input.name != null ? { name: input.name } : {}),
        ...(input.type != null ? { type: input.type } : {}),
        ...(input.currency != null ? { currency: input.currency.toUpperCase() } : {}),
        ...(input.balance != null ? { balance: input.balance } : {}),
      },
    });
    return { data: { ...item, balance: toNum(item.balance) } };
  });

  app.delete("/accounts/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.account.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Account not found");
    await prisma.account.delete({ where: { id } });
    return reply.status(204).send();
  });

  // Snapshots
  app.get("/snapshots", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.netWorthSnapshot.findMany({
      where: { userId: user.id },
      orderBy: { date: "asc" },
    });
    return { data: items.map((s) => ({ ...s, amount: toNum(s.amount) })) };
  });

  app.post("/snapshots", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createNetWorthSnapshotSchema.parse(request.body);
    const item = await prisma.netWorthSnapshot.create({
      data: {
        userId: user.id,
        date: input.date,
        amount: input.amount,
        currency: input.currency.toUpperCase(),
      },
    });
    return reply.status(201).send({ data: { ...item, amount: toNum(item.amount) } });
  });

  app.patch("/snapshots/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateNetWorthSnapshotSchema.parse(request.body);
    const existing = await prisma.netWorthSnapshot.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Snapshot not found");
    const item = await prisma.netWorthSnapshot.update({
      where: { id },
      data: {
        ...(input.date != null ? { date: input.date } : {}),
        ...(input.amount != null ? { amount: input.amount } : {}),
        ...(input.currency != null ? { currency: input.currency.toUpperCase() } : {}),
      },
    });
    return { data: { ...item, amount: toNum(item.amount) } };
  });

  app.delete("/snapshots/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.netWorthSnapshot.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Snapshot not found");
    await prisma.netWorthSnapshot.delete({ where: { id } });
    return reply.status(204).send();
  });

  // Transactions
  app.get("/transactions", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.transaction.findMany({
      where: { userId: user.id },
      orderBy: { date: "desc" },
      take: 100,
    });
    return { data: items.map((t) => ({ ...t, amount: toNum(t.amount) })) };
  });

  app.post("/transactions", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createTransactionSchema.parse(request.body);
    await assertOwnedAccount(user.id, input.accountId);
    const item = await prisma.transaction.create({
      data: {
        userId: user.id,
        accountId: input.accountId ?? null,
        date: input.date,
        amount: input.amount,
        currency: input.currency.toUpperCase(),
        category: input.category ?? null,
        description: input.description ?? null,
        type: input.type,
      },
    });
    return reply.status(201).send({ data: { ...item, amount: toNum(item.amount) } });
  });

  app.patch("/transactions/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateTransactionSchema.parse(request.body);
    const existing = await prisma.transaction.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Transaction not found");
    if (input.accountId !== undefined) await assertOwnedAccount(user.id, input.accountId);
    const item = await prisma.transaction.update({
      where: { id },
      data: {
        ...(input.accountId !== undefined ? { accountId: input.accountId } : {}),
        ...(input.date != null ? { date: input.date } : {}),
        ...(input.amount != null ? { amount: input.amount } : {}),
        ...(input.currency != null ? { currency: input.currency.toUpperCase() } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.type != null ? { type: input.type } : {}),
      },
    });
    return { data: { ...item, amount: toNum(item.amount) } };
  });

  app.delete("/transactions/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.transaction.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Transaction not found");
    await prisma.transaction.delete({ where: { id } });
    return reply.status(204).send();
  });

  // Holdings
  app.get("/holdings", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.holding.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    return {
      data: items.map((h) => ({
        ...h,
        quantity: toNum(h.quantity),
        costBasis: h.costBasis == null ? null : toNum(h.costBasis),
      })),
    };
  });

  app.post("/holdings", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createHoldingSchema.parse(request.body);
    await assertOwnedAccount(user.id, input.accountId);
    const item = await prisma.holding.create({
      data: {
        userId: user.id,
        accountId: input.accountId ?? null,
        symbol: input.symbol.toUpperCase(),
        name: input.name ?? null,
        quantity: input.quantity,
        costBasis: input.costBasis ?? null,
        currency: input.currency.toUpperCase(),
      },
    });
    return reply.status(201).send({
      data: {
        ...item,
        quantity: toNum(item.quantity),
        costBasis: item.costBasis == null ? null : toNum(item.costBasis),
      },
    });
  });

  app.patch("/holdings/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateHoldingSchema.parse(request.body);
    const existing = await prisma.holding.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Holding not found");
    if (input.accountId !== undefined) await assertOwnedAccount(user.id, input.accountId);
    const item = await prisma.holding.update({
      where: { id },
      data: {
        ...(input.accountId !== undefined ? { accountId: input.accountId } : {}),
        ...(input.symbol != null ? { symbol: input.symbol.toUpperCase() } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.quantity != null ? { quantity: input.quantity } : {}),
        ...(input.costBasis !== undefined ? { costBasis: input.costBasis } : {}),
        ...(input.currency != null ? { currency: input.currency.toUpperCase() } : {}),
      },
    });
    return {
      data: {
        ...item,
        quantity: toNum(item.quantity),
        costBasis: item.costBasis == null ? null : toNum(item.costBasis),
      },
    };
  });

  app.delete("/holdings/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.holding.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Holding not found");
    await prisma.holding.delete({ where: { id } });
    return reply.status(204).send();
  });
}