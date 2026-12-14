import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { toApiError } from "../lib/errors.js";

type ZodIssueLike = { path?: Array<string | number>; message: string };
function issuesToFields(issues: ZodIssueLike[]) {
  const fields: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = (issue.path ?? []).join(".") || "form";
    fields[key] = fields[key] ? [...fields[key], issue.message] : [issue.message];
  }
  return { error: { code: "VALIDATION_ERROR", message: "Invalid request data", fields } };
}

function tryParseZodIssuesFromMessage(error: unknown): ZodIssueLike[] | null {
  if (!error || typeof error !== "object") return null;
  const msg = (error as { message?: unknown }).message;
  if (typeof msg !== "string" || !msg.trim().startsWith("[")) return null;
  try {
    const parsed = JSON.parse(msg);
    if (Array.isArray(parsed) && parsed.every((i) => i && typeof i === "object" && "message" in i)) {
      return parsed as ZodIssueLike[];
    }
  } catch {
    return null;
  }
  return null;
}

function extractZodIssues(error: unknown): ZodIssueLike[] | null {
  if (error instanceof ZodError) return error.issues as ZodIssueLike[];
  if (!error || typeof error !== "object") return tryParseZodIssuesFromMessage(error);
  const e = error as Record<string, unknown> & { cause?: unknown };
  if (Array.isArray(e.issues)) return e.issues as ZodIssueLike[];
  if (Array.isArray(e.validation)) return e.validation as ZodIssueLike[];
  if (e.cause) {
    const fromCause = extractZodIssues(e.cause);
    if (fromCause) return fromCause;
  }
  const ctor = e.constructor?.name;
  if (ctor === "ZodError" && Array.isArray(e.errors)) return e.errors as ZodIssueLike[];
  if (ctor === "ZodError") return tryParseZodIssuesFromMessage(error);
  return tryParseZodIssuesFromMessage(error);
}

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error, _request, reply) => {
    const zodIssues = extractZodIssues(error);
    if (zodIssues) {
      return reply.status(400).send(issuesToFields(zodIssues));
    }

    // Fastify emits 4xx errors for malformed JSON, unsupported media types,
    // body-limit violations, etc. Preserve those client-error statuses instead
    // of collapsing them into INTERNAL_ERROR/500.
    const fastifyError = error as { statusCode?: unknown; code?: unknown; message?: unknown };
    const status = fastifyError.statusCode;
    if (typeof status === "number" && status >= 400 && status < 500) {
      return reply.status(status).send({
        error: {
          code: typeof fastifyError.code === "string" ? fastifyError.code : "BAD_REQUEST",
          message: typeof fastifyError.message === "string" ? fastifyError.message : "Invalid request",
        },
      });
    }

    const { statusCode, body } = toApiError(error);
    if (statusCode >= 500) {
      app.log.error({ err: error }, "Unhandled server error");
    }
    return reply.status(statusCode).send(body);
  });
}

// Back-compat named export; not wrapped as fastify-plugin so prefer registerErrorHandler in app bootstrap.
export async function errorHandlerPlugin(app: FastifyInstance) {
  registerErrorHandler(app);
}
