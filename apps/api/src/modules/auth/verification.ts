import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../../env.js";

export const VERIFICATION_CODE_LENGTH = 6;
export const VERIFICATION_TTL_MS = 15 * 60 * 1000;
export const VERIFICATION_MAX_ATTEMPTS = 5;
export const VERIFICATION_RESEND_COOLDOWN_MS = 60 * 1000;

/**
 * Six-digit codes are generated with a CSPRNG. `randomInt` rejects values that
 * would bias the distribution, unlike `Math.random` or `% 1_000_000`.
 */
export function generateVerificationCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(VERIFICATION_CODE_LENGTH, "0");
}

/**
 * Hash the code with a server-side pepper before storing it. A six-digit code
 * has only one million possibilities, so a plain hash would be reversible from
 * a database dump; the HMAC secret prevents offline brute force.
 */
export function hashVerificationCode(userId: string, code: string): string {
  return createHmac("sha256", env.SESSION_SECRET)
    .update(`${userId}:${code}`)
    .digest("hex");
}

/** Constant-time comparison of two hex-encoded hashes. */
export function verificationCodeMatches(storedHash: string, candidateHash: string): boolean {
  const stored = Buffer.from(storedHash, "hex");
  const candidate = Buffer.from(candidateHash, "hex");
  return stored.length === candidate.length && timingSafeEqual(stored, candidate);
}
