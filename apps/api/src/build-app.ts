import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import { randomBytes } from "node:crypto";
import { env } from "./env.js";
import { AppError } from "./lib/errors.js";
import { registerApiModules } from "./modules/index.js";
import { registerErrorHandler } from "./plugins/error-handler.js";
import { prismaPlugin } from "./plugins/prisma.js";

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: env.NODE_ENV !== "test" });

  await app.register(cors, {
    origin: env.WEB_ORIGIN,
    credentials: true,
  });
  await app.register(cookie);
  registerErrorHandler(app);
  await app.register(prismaPlugin);

  app.addHook("onRequest", async (request, reply) => {
    if (!request.cookies.lm_csrf) {
      const token = randomBytes(24).toString("base64url");
      reply.setCookie("lm_csrf", token, {
        httpOnly: false,
        sameSite: "lax",
        secure: env.NODE_ENV === "production",
        path: "/",
      });
      (request.cookies as Record<string, string | undefined>).lm_csrf = token;
    }
  });

  app.addHook("preHandler", async (request) => {
    const method = request.method.toUpperCase();
    if (["GET", "HEAD", "OPTIONS"].includes(method)) return;
    if (!request.url.startsWith("/api/")) return;

    const cookieToken = request.cookies.lm_csrf;
    const headerToken = request.headers["x-csrf-token"];
    const headerValue = Array.isArray(headerToken) ? headerToken[0] : headerToken;
    if (!cookieToken || !headerValue || cookieToken !== headerValue) {
      throw new AppError(403, "CSRF_INVALID", "Invalid or missing CSRF token");
    }
  });

  app.get("/health", async () => ({ ok: true }));
  await registerApiModules(app);
  await app.ready();
  return app;
}
