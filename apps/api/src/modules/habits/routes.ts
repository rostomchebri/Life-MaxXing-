import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createHabitLogSchema, createHabitSchema, updateHabitSchema } from "@life-maxxing/shared";
import { AppError } from "../../lib/errors.js";
import { requireSessionUser } from "../../lib/auth.js";
import { prisma } from "../../lib/prisma.js";

const idParams = z.object({ id: z.string().min(1) });

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0,0,0,0); return x; }
function endOfDay(d: Date) { const x = new Date(d); x.setHours(23,59,59,999); return x; }

export async function habitsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", async (request) => {
    await requireSessionUser(request);
  });

  app.get("/summary", async (request) => {
    const user = await requireSessionUser(request);
    const today = new Date();
    const habits = await prisma.habit.findMany({ where: { userId: user.id, active: true }, include: { logs: { orderBy: { date: "desc" }, take: 30 } } });
    const todayStart = startOfDay(today);
    const todayEnd = endOfDay(today);
    const completedToday = await prisma.habitLog.count({ where: { completed: true, date: { gte: todayStart, lte: todayEnd }, habit: { userId: user.id } } });
    // simple streak: max consecutive days with any completed log ending today/yesterday across all habits (approximation)
    let streak = 0;
    const logDays = new Set<string>();
    for (const h of habits) for (const l of h.logs) if (l.completed) logDays.add(startOfDay(new Date(l.date)).toISOString());
    let cursor = startOfDay(today);
    for (let i = 0; i < 365; i++) {
      const key = cursor.toISOString();
      if (logDays.has(key)) { streak++; cursor = new Date(cursor.getTime() - 86400000); }
      else if (i === 0) { cursor = new Date(cursor.getTime() - 86400000); }
      else break;
    }
    return { data: { active: habits.length, completedToday, streak } };
  });

  app.get("/", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.habit.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { logs: { orderBy: { date: "desc" }, take: 14 } } });
    return { data: items };
  });

  app.post("/", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createHabitSchema.parse(request.body);
    const item = await prisma.habit.create({ data: { userId: user.id, name: input.name, description: input.description ?? null, color: input.color ?? null, active: input.active } });
    return reply.status(201).send({ data: item });
  });

  app.patch("/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateHabitSchema.parse(request.body);
    const existing = await prisma.habit.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Habit not found");
    const item = await prisma.habit.update({ where: { id }, data: { ...(input.name != null ? { name: input.name } : {}), ...(input.description !== undefined ? { description: input.description } : {}), ...(input.color !== undefined ? { color: input.color } : {}), ...(input.active != null ? { active: input.active } : {}) } });
    return { data: item };
  });

  app.delete("/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.habit.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Habit not found");
    await prisma.habit.delete({ where: { id } });
    return reply.status(204).send();
  });

  app.get("/logs", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.habitLog.findMany({ where: { habit: { userId: user.id } }, orderBy: { date: "desc" }, take: 100 });
    return { data: items };
  });

  app.post("/logs", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createHabitLogSchema.parse(request.body);
    const habit = await prisma.habit.findFirst({ where: { id: input.habitId, userId: user.id } });
    if (!habit) throw new AppError(404, "NOT_FOUND", "Habit not found");
    const day = startOfDay(new Date(input.date));
    const item = await prisma.habitLog.upsert({
      where: { habitId_date: { habitId: input.habitId, date: day } },
      update: { completed: input.completed, note: input.note ?? null },
      create: { habitId: input.habitId, date: day, completed: input.completed, note: input.note ?? null },
    });
    return reply.status(201).send({ data: item });
  });

  app.delete("/logs/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const log = await prisma.habitLog.findFirst({ where: { id }, include: { habit: true } });
    if (!log || log.habit.userId !== user.id) throw new AppError(404, "NOT_FOUND", "Log not found");
    await prisma.habitLog.delete({ where: { id } });
    return reply.status(204).send();
  });
}
