import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createCountryVisitSchema, createPlannedTripSchema, createTripSchema, updatePlannedTripSchema, updateTripSchema } from "@life-maxxing/shared";
import { AppError } from "../../lib/errors.js";
import { requireSessionUser } from "../../lib/auth.js";
import { prisma } from "../../lib/prisma.js";

const idParams = z.object({ id: z.string().min(1) });

export async function travelRoutes(app: FastifyInstance) {
  app.addHook("preHandler", async (request) => {
    await requireSessionUser(request);
  });

  app.get("/summary", async (request) => {
    const user = await requireSessionUser(request);
    const [trips, planned, countries] = await Promise.all([
      prisma.trip.count({ where: { userId: user.id } }),
      prisma.plannedTrip.count({ where: { userId: user.id } }),
      prisma.countryVisit.findMany({ where: { userId: user.id }, select: { country: true } }),
    ]);
    const uniqueCountries = new Set(countries.map((c) => c.country.trim().toLowerCase()).filter(Boolean)).size;
    return { data: { countries: uniqueCountries, trips, planned } };
  });

  app.get("/trips", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.trip.findMany({ where: { userId: user.id }, orderBy: [{ startDate: "desc" }, { createdAt: "desc" }], include: { visits: true } });
    return { data: items };
  });
  app.post("/trips", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createTripSchema.parse(request.body);
    const item = await prisma.trip.create({ data: { userId: user.id, name: input.name, startDate: input.startDate ?? null, endDate: input.endDate ?? null, notes: input.notes ?? null } });
    return reply.status(201).send({ data: item });
  });
  app.patch("/trips/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updateTripSchema.parse(request.body);
    const existing = await prisma.trip.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Trip not found");
    const item = await prisma.trip.update({ where: { id }, data: { ...(input.name != null ? { name: input.name } : {}), ...(input.startDate !== undefined ? { startDate: input.startDate } : {}), ...(input.endDate !== undefined ? { endDate: input.endDate } : {}), ...(input.notes !== undefined ? { notes: input.notes } : {}) } });
    return { data: item };
  });
  app.delete("/trips/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.trip.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Trip not found");
    await prisma.trip.delete({ where: { id } });
    return reply.status(204).send();
  });

  app.get("/countries", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.countryVisit.findMany({ where: { userId: user.id }, orderBy: [{ visitedAt: "desc" }, { createdAt: "desc" }] });
    return { data: items };
  });
  app.post("/countries", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createCountryVisitSchema.parse(request.body);
    if (input.tripId) {
      const trip = await prisma.trip.findFirst({ where: { id: input.tripId, userId: user.id } });
      if (!trip) throw new AppError(404, "NOT_FOUND", "Trip not found");
    }
    const item = await prisma.countryVisit.create({ data: { userId: user.id, tripId: input.tripId ?? null, country: input.country, city: input.city ?? null, visitedAt: input.visitedAt ?? null, notes: input.notes ?? null } });
    return reply.status(201).send({ data: item });
  });
  app.delete("/countries/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.countryVisit.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Visit not found");
    await prisma.countryVisit.delete({ where: { id } });
    return reply.status(204).send();
  });

  app.get("/planned", async (request) => {
    const user = await requireSessionUser(request);
    const items = await prisma.plannedTrip.findMany({ where: { userId: user.id }, orderBy: [{ startDate: "asc" }, { createdAt: "desc" }] });
    return { data: items };
  });
  app.post("/planned", async (request, reply) => {
    const user = await requireSessionUser(request);
    const input = createPlannedTripSchema.parse(request.body);
    const item = await prisma.plannedTrip.create({ data: { userId: user.id, destination: input.destination, startDate: input.startDate ?? null, endDate: input.endDate ?? null, notes: input.notes ?? null } });
    return reply.status(201).send({ data: item });
  });
  app.patch("/planned/:id", async (request) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const input = updatePlannedTripSchema.parse(request.body);
    const existing = await prisma.plannedTrip.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Planned trip not found");
    const item = await prisma.plannedTrip.update({ where: { id }, data: { ...(input.destination != null ? { destination: input.destination } : {}), ...(input.startDate !== undefined ? { startDate: input.startDate } : {}), ...(input.endDate !== undefined ? { endDate: input.endDate } : {}), ...(input.notes !== undefined ? { notes: input.notes } : {}) } });
    return { data: item };
  });
  app.delete("/planned/:id", async (request, reply) => {
    const user = await requireSessionUser(request);
    const { id } = idParams.parse(request.params);
    const existing = await prisma.plannedTrip.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Planned trip not found");
    await prisma.plannedTrip.delete({ where: { id } });
    return reply.status(204).send();
  });
}
