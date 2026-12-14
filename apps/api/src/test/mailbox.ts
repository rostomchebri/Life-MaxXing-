import type { SendEmailInput } from "../lib/email.js";
import {
  setEmailConfiguredForTests,
  setEmailTransportForTests,
} from "../lib/email.js";

export type CapturedEmail = SendEmailInput & { id: string; sentAt: number };

const mailbox: CapturedEmail[] = [];

let sequence = 0;

/** Install an in-memory transport so the suite never contacts Resend. */
export function enableTestEmail(): void {
  mailbox.length = 0;
  sequence = 0;
  setEmailConfiguredForTests(true);
  setEmailTransportForTests(async (input) => {
    sequence += 1;
    const id = `test-email-${sequence}`;
    mailbox.push({ ...input, id, sentAt: Date.now() });
    return { id };
  });
}

/** Simulate a provider/network failure on every send. */
export function failTestEmail(): void {
  mailbox.length = 0;
  setEmailConfiguredForTests(true);
  setEmailTransportForTests(async () => {
    throw new Error("Simulated Resend network failure");
  });
}

/** Simulate a deployment where RESEND_API_KEY is missing. */
export function disableTestEmailConfiguration(): void {
  mailbox.length = 0;
  setEmailConfiguredForTests(false);
  setEmailTransportForTests(null);
}

export function emailsTo(address: string): CapturedEmail[] {
  const normalized = address.trim().toLowerCase();
  return mailbox.filter((message) => message.to.trim().toLowerCase() === normalized);
}

export function latestEmailTo(address: string): CapturedEmail | undefined {
  return emailsTo(address).at(-1);
}

export function latestVerificationCode(address: string): string {
  const email = latestEmailTo(address);
  if (!email) {
    throw new Error(`No email captured for ${address}`);
  }
  const body = email.text ?? email.html;
  const match = /\b(\d{6})\b/.exec(body);
  if (!match?.[1]) {
    throw new Error(`No 6-digit verification code found in email to ${address}`);
  }
  return match[1];
}

export function clearTestMailbox(): void {
  mailbox.length = 0;
}
