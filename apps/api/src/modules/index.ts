import type { FastifyInstance } from "fastify";
import { authRoutes } from "./auth/routes.js";
import { wealthRoutes } from "./wealth/routes.js";
import { fitnessRoutes } from "./fitness/routes.js";
import { travelRoutes } from "./travel/routes.js";
import { habitsRoutes } from "./habits/routes.js";
import { goalsRoutes } from "./goals/routes.js";

export async function registerApiModules(app: FastifyInstance) {
  await app.register(async (v1) => {
    await v1.register(authRoutes, { prefix: "/auth" });
    await v1.register(wealthRoutes, { prefix: "/wealth" });
    await v1.register(fitnessRoutes, { prefix: "/fitness" });
    await v1.register(travelRoutes, { prefix: "/travel" });
    await v1.register(habitsRoutes, { prefix: "/habits" });
    await v1.register(goalsRoutes, { prefix: "/goals" });
  }, { prefix: "/api/v1" });
}
