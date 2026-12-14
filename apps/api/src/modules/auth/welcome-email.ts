import { sendEmail } from "../../lib/email.js";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendWelcomeEmail(input: {
  email: string;
  name: string | null;
}): Promise<{ id: string }> {
  const displayName = input.name?.trim() || input.email.split("@")[0] || "there";
  const safeName = escapeHtml(displayName);

  return sendEmail({
    to: input.email,
    subject: "Welcome to Life Maxxing",
    html: `
      <div style="font-family: -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; color: #111827;">
        <h1 style="font-size: 20px; margin: 0 0 12px;">Welcome aboard, ${safeName}!</h1>
        <p style="margin: 0 0 12px;">Your Life Maxxing account is ready. Start by setting a goal, tracking a habit, or logging your net worth.</p>
        <p style="margin: 0 0 12px;">Small, consistent steps add up. We are glad you are here.</p>
        <p style="margin: 24px 0 0; color: #6b7280; font-size: 13px;">Life Maxxing</p>
      </div>
    `.trim(),
    text: `Welcome aboard, ${displayName}!\n\nYour Life Maxxing account is ready. Start by setting a goal, tracking a habit, or logging your net worth.\n\nSmall, consistent steps add up. We are glad you are here.\n\nLife Maxxing`,
  });
}
