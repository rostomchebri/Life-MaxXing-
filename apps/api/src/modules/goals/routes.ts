import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createGoalSchema, createMilestoneSchema, updateGoalSchema, updateMilestoneSchema } from "@life-maxxing/shared";
import { AppError } from "../../lib/errors.js";
import { requireSessionUser } from "../../lib/auth.js";
import { prisma } from "../../lib/prisma.js";

const idParams = z.object({ id: z.string().min(1) });

export async function goalsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", async (request) => {
    await requireSessionUser(request);
  });

  app.get("/summary", async (request) => {
    const user = await requireSessionUser(request);
    const [active, milestones] = await Promise.all([
      prisma.goal.count({ where: { userId: user.id, status: "active" } }),
      prisma.milestone.findMany({ where: { goal: { userId: user.id } }, select: { completed: true } }),
    ]);
    const totalMilestones = milestones.length;
    const completedMilestones = milestones.filter((m) => m.completed).length;
    return { data: { active, completedMilestones, totalMilestones } };
  });

  app.get("/", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.goal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { milestones: { orderBy: { sortOrder: "asc" } } },
    });
    return { data: items };
  });

  app.post("/", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createGoalSchema.parse(request.body);
    const item = await prisma.goal.create({
      data: {
        userId: user.id,
        title: input.title,
        description: input.description ?? null,
        targetDate: input.targetDate ?? null,
        status: input.status ?? "active",
        linkedModule: input.linkedModule ?? null,
        linkedEntityId: input.linkedEntityId ?? null,
      },
      include: { milestones: true },
    });
    return reply.status(201).send({ data: item });
  });

  app.patch("/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateGoalSchema.parse(request.body);
    const existing = await prisma.goal.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Goal not found");
    const item = await prisma.goal.update({
      where: { id },
      data: {
        ...(input.title != null ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.targetDate !== undefined ? { targetDate: input.targetDate } : {}),
        ...(input.status != null ? { status: input.status } : {}),
        ...(input.linkedModule !== undefined ? { linkedModule: input.linkedModule } : {}),
        ...(input.linkedEntityId !== undefined ? { linkedEntityId: input.linkedEntityId } : {}),
      },
      include: { milestones: { orderBy: { sortOrder: "asc" } } },
    });
    return { data: item };
  });

  app.delete("/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.goal.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Goal not found");
    await prisma.goal.delete({ where: { id } });
    return reply.status(204).send();
  });

  app.post("/milestones", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createMilestoneSchema.parse(request.body);
    const goal = await prisma.goal.findFirst({ where: { id: input.goalId, userId: user.id } });
    if (!goal) throw new AppError(404, "NOT_FOUND", "Goal not found");
    const item = await prisma.milestone.create({
      data: {
        goalId: input.goalId,
        title: input.title,
        dueDate: input.dueDate ?? null,
        sortOrder: input.sortOrder ?? 0,
      },
    });
    return reply.status(201).send({ data: item });
  });

  app.patch("/milestones/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateMilestoneSchema.parse(request.body);
    const ms = await prisma.milestone.findFirst({ where: { id }, include: { goal: true } });
    if (!ms || ms.goal.userId !== user.id) throw new AppError(404, "NOT_FOUND", "Milestone not found");
    const item = await prisma.milestone.update({
      where: { id },
      data: {
        ...(input.title != null ? { title: input.title } : {}),
        ...(input.completed != null ? { completed: input.completed, completedAt: input.completed ? new Date() : null } : {}),
        ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
        ...(input.sortOrder != null ? { sortOrder: input.sortOrder } : {}),
      },
    });
    return { data: item };
  });

  app.delete("/milestones/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const ms = await prisma.milestone.findFirst({ where: { id }, include: { goal: true } });
    if (!ms || ms.goal.userId !== user.id) throw new AppError(404, "NOT_FOUND", "Milestone not found");
    await prisma.milestone.delete({ where: { id } });
    return reply.status(204).send();
  });
}
