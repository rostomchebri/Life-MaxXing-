import "dotenv/config";
import { z } from "zod";

// Treat blank values in `.env` (for example `RESEND_API_KEY=`) as unset so a
// freshly copied example file does not fail startup or disable the defaults.
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(16),
  WEB_ORIGIN: z.string().url(),
  PORT: z.coerce.number().int().positive().default(3000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  // Public URL of the web app. Used for links in transactional email. Defaults
  // to the local Vite dev server so existing local setups keep booting.
  APP_URL: z.preprocess(
    emptyToUndefined,
    z.string().trim().url().default("http://localhost:5173"),
  ),
  // Transactional email (Resend). Optional so the app still boots without it;
  // registration is rejected with a clear configuration error until a key is set.
  RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
  // May be a plain address or a display-name form such as
  // "Life Maxxing <hello@example.com>". Defaults to Resend's test sender.
  EMAIL_FROM: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).default("onboarding@resend.dev"),
  ),
  // Optional Resend API base URL. Only needed for a local mock/proxy during
  // automated tests; leave unset in production.
  RESEND_BASE_URL: z.preprocess(emptyToUndefined, z.string().trim().url().optional()),
});

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse(process.env);
