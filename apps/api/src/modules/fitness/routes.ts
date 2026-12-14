import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  createBodyMetricSchema,
  createExerciseSchema,
  createWorkoutSchema,
  createWorkoutSetSchema,
  updateBodyMetricSchema,
  updateExerciseSchema,
  updateWorkoutSchema,
} from "@life-maxxing/shared";
import { AppError } from "../../lib/errors.js";
import { requireSessionUser } from "../../lib/auth.js";
import { prisma } from "../../lib/prisma.js";

const idParams = z.object({ id: z.string().min(1) });
function toNum(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v);
  if (typeof v === "object" && "toString" in v) return Number((v as { toString(): string }).toString());
  return Number(v);
}

async function countPersonalRecords(userId: string): Promise<number> {
  const weightedSets = await prisma.workoutSet.findMany({
    where: {
      workout: { userId },
      weight: { not: null },
    },
    orderBy: [
      { workout: { date: "asc" } },
      { createdAt: "asc" },
      { id: "asc" },
    ],
    select: { exerciseId: true, weight: true, unit: true },
  });

  // A personal record is the first positive weight logged for an exercise/unit
  // pair, plus each later strict improvement. Equal or lower weights and sets
  // without a weight do not count. Units and exercises are tracked separately.
  const bestByExerciseAndUnit = new Map<string, number>();
  let prs = 0;
  for (const set of weightedSets) {
    const weight = toNum(set.weight);
    if (weight == null || !Number.isFinite(weight) || weight <= 0) continue;
    const key = `${set.exerciseId}:${(set.unit ?? "").trim().toLowerCase()}`;
    const previousBest = bestByExerciseAndUnit.get(key);
    if (previousBest === undefined || weight > previousBest) {
      bestByExerciseAndUnit.set(key, weight);
      prs += 1;
    }
  }
  return prs;
}

export async function fitnessRoutes(app: FastifyInstance) {
  app.addHook("preHandler", async (request) => {
    await requireSessionUser(request);
  });

  app.get("/summary", async (request) => {
    const user = await requireSessionUser(request);
    const [workouts, metrics, prs] = await Promise.all([
      prisma.workout.count({ where: { userId: user.id } }),
      prisma.bodyMetric.count({ where: { userId: user.id } }),
      countPersonalRecords(user.id),
    ]);
    return { data: { workouts, metrics, prs } };
  });

  // Exercises
  app.get("/exercises", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.exercise.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } });
    return { data: items };
  });
  app.post("/exercises", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createExerciseSchema.parse(request.body);
    const item = await prisma.exercise.create({
      data: { userId: user.id, name: input.name, category: input.category ?? null, notes: input.notes ?? null },
    });
    return reply.status(201).send({ data: item });
  });
  app.patch("/exercises/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateExerciseSchema.parse(request.body);
    const existing = await prisma.exercise.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Exercise not found");
    const item = await prisma.exercise.update({ where: { id }, data: { ...(input.name != null ? { name: input.name } : {}), ...(input.category !== undefined ? { category: input.category } : {}), ...(input.notes !== undefined ? { notes: input.notes } : {}) } });
    return { data: item };
  });
  app.delete("/exercises/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.exercise.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Exercise not found");
    await prisma.exercise.delete({ where: { id } });
    return reply.status(204).send();
  });

  // Workouts
  app.get("/workouts", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.workout.findMany({
      where: { userId: user.id },
      orderBy: { date: "desc" },
      include: { sets: true },
      take: 50,
    });
    return { data: items.map((w) => ({ ...w, sets: w.sets.map((s) => ({ ...s, weight: toNum(s.weight), distance: toNum(s.distance) })) })) };
  });
  app.post("/workouts", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createWorkoutSchema.parse(request.body);
    const item = await prisma.workout.create({
      data: { userId: user.id, date: input.date, name: input.name ?? null, notes: input.notes ?? null },
      include: { sets: true },
    });
    return reply.status(201).send({ data: item });
  });
  app.patch("/workouts/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateWorkoutSchema.parse(request.body);
    const existing = await prisma.workout.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Workout not found");
    const item = await prisma.workout.update({ where: { id }, data: { ...(input.date != null ? { date: input.date } : {}), ...(input.name !== undefined ? { name: input.name } : {}), ...(input.notes !== undefined ? { notes: input.notes } : {}) }, include: { sets: true } });
    return { data: item };
  });
  app.delete("/workouts/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.workout.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Workout not found");
    await prisma.workout.delete({ where: { id } });
    return reply.status(204).send();
  });

  // Sets
  app.post("/sets", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createWorkoutSetSchema.parse(request.body);
    const workout = await prisma.workout.findFirst({ where: { id: input.workoutId, userId: user.id } });
    const exercise = await prisma.exercise.findFirst({ where: { id: input.exerciseId, userId: user.id } });
    if (!workout || !exercise) throw new AppError(404, "NOT_FOUND", "Workout or exercise not found");
    const item = await prisma.workoutSet.create({
      data: {
        workoutId: input.workoutId,
        exerciseId: input.exerciseId,
        reps: input.reps ?? null,
        weight: input.weight ?? null,
        unit: input.unit ?? null,
        durationSec: input.durationSec ?? null,
        distance: input.distance ?? null,
        notes: input.notes ?? null,
      },
    });
    return reply.status(201).send({ data: { ...item, weight: toNum(item.weight), distance: toNum(item.distance) } });
  });
  app.delete("/sets/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const set = await prisma.workoutSet.findFirst({ where: { id }, include: { workout: true } });
    if (!set || set.workout.userId !== user.id) throw new AppError(404, "NOT_FOUND", "Set not found");
    await prisma.workoutSet.delete({ where: { id } });
    return reply.status(204).send();
  });

  // Body metrics
  app.get("/body-metrics", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.bodyMetric.findMany({ where: { userId: user.id }, orderBy: { date: "desc" }, take: 100 });
    return { data: items.map((m) => ({ ...m, value: toNum(m.value) })) };
  });
  app.post("/body-metrics", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createBodyMetricSchema.parse(request.body);
    const item = await prisma.bodyMetric.create({ data: { userId: user.id, date: input.date, type: input.type, value: input.value, unit: input.unit } });
    return reply.status(201).send({ data: { ...item, value: toNum(item.value) } });
  });
  app.patch("/body-metrics/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateBodyMetricSchema.parse(request.body);
    const existing = await prisma.bodyMetric.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Metric not found");
    const item = await prisma.bodyMetric.update({ where: { id }, data: { ...(input.date != null ? { date: input.date } : {}), ...(input.type != null ? { type: input.type } : {}), ...(input.value != null ? { value: input.value } : {}), ...(input.unit != null ? { unit: input.unit } : {}) } });
    return { data: { ...item, value: toNum(item.value) } };
  });
  app.delete("/body-metrics/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.bodyMetric.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Metric not found");
    await prisma.bodyMetric.delete({ where: { id } });
    return reply.status(204).send();
  });
}
