import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";

export async function prismaPlugin(app: FastifyInstance) {
  app.addHook("onClose", async () => {
    await prisma.$disconnect();
  });
}
