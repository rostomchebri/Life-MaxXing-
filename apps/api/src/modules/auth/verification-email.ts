import { sendEmail } from "../../lib/email.js";
import { env } from "../../env.js";
import { VERIFICATION_TTL_MS } from "./verification.js";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function verificationUrl(email: string): string {
  const base = env.APP_URL.replace(/\/$/, "");
  return `${base}/verify-email?email=${encodeURIComponent(email)}`;
}

export async function sendVerificationEmail(input: {
  email: string;
  name: string | null;
  code: string;
  expiresAt: Date;
}): Promise<{ id: string }> {
  const displayName = input.name?.trim() || input.email.split("@")[0] || "there";
  const safeName = escapeHtml(displayName);
  const minutes = Math.round(VERIFICATION_TTL_MS / 60_000);
  const link = verificationUrl(input.email);

  return sendEmail({
    to: input.email,
    subject: "Verify your Life Maxxing email",
    html: `
      <div style="font-family: -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; color: #111827;">
        <h1 style="font-size: 20px; margin: 0 0 12px;">Welcome, ${safeName}</h1>
        <p style="margin: 0 0 12px;">Use the code below to verify your email and finish creating your Life Maxxing account.</p>
        <p style="margin: 0 0 12px; font-size: 32px; font-weight: 600; letter-spacing: 0.35em;">${input.code}</p>
        <p style="margin: 0 0 12px;">This code expires in ${minutes} minutes. If you did not create an account, you can ignore this email.</p>
        <p style="margin: 0 0 12px;">You can also open <a href="${escapeHtml(link)}" style="color: #8a7448;">the verification page</a> and enter the code there.</p>
        <p style="margin: 24px 0 0; color: #6b7280; font-size: 13px;">Life Maxxing</p>
      </div>
    `.trim(),
    text: `Welcome, ${displayName}\n\nUse this code to verify your email and finish creating your Life Maxxing account:\n\n${input.code}\n\nThis code expires in ${minutes} minutes. If you did not create an account, you can ignore this email.\n\nVerification page: ${link}\n\nLife Maxxing`,
  });
}
