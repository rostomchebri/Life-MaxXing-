import { emailSchema } from "@life-maxxing/shared";
import { env } from "../src/env.js";
import { sendEmail } from "../src/lib/email.js";

const cliRecipient = process.argv.slice(2).find((arg) => arg !== "--");
const to = cliRecipient ?? process.env.TEST_EMAIL_TO;

if (!to) {
  console.error(
    "Usage: pnpm --filter @life-maxxing/api email:test -- you@example.com",
  );
  process.exit(1);
}

let recipient: string;
try {
  recipient = emailSchema.parse(to);
} catch {
  console.error(`"${to}" is not a valid email address.`);
  process.exit(1);
}

if (!env.RESEND_API_KEY) {
  console.error(
    "RESEND_API_KEY is not set. Add it to apps/api/.env before sending.",
  );
  process.exit(1);
}

const sentAt = new Date().toISOString();

try {
  const { id } = await sendEmail({
    to: recipient,
    subject: "Life Maxxing email test",
    html: `
      <div style="font-family: -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; color: #111827;">
        <h1 style="font-size: 20px; margin: 0 0 12px;">Resend is wired up correctly</h1>
        <p style="margin: 0 0 12px;">This test email was sent from the Life Maxxing API.</p>
        <p style="margin: 0; color: #6b7280; font-size: 13px;">Sent at ${sentAt}</p>
      </div>
    `.trim(),
    text: `Resend is wired up correctly\n\nThis test email was sent from the Life Maxxing API.\n\nSent at ${sentAt}`,
  });

  process.stdout.write(`Test email sent to ${recipient} (id: ${id})\n`);
} catch (error) {
  console.error("Failed to send test email:", error);
  process.exit(1);
}
