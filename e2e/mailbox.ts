import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export type MockEmail = {
  id: string;
  to: string;
  from: string;
  subject: string;
  html?: string;
  text?: string;
  receivedAt: string;
};

/** Default to `<repo>/test-results/...` regardless of the caller's cwd. */
const DEFAULT_MAILBOX = resolve(__dirname, "../test-results/resend-mailbox.json");

export function mailboxPath(): string {
  const override = process.env.MOCK_RESEND_MAILBOX;
  return override ? resolve(process.cwd(), override) : DEFAULT_MAILBOX;
}

async function readMailbox(): Promise<MockEmail[]> {
  try {
    const raw = await readFile(mailboxPath(), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as MockEmail[]) : [];
  } catch {
    return [];
  }
}

function extractCode(body: string): string | undefined {
  return /\b(\d{6})\b/.exec(body)?.[1];
}

/**
 * Poll the mock Resend mailbox until the newest verification email for this
 * address contains a code. The API writes the mailbox before responding, so
 * this normally resolves on the first read.
 */
export async function waitForVerificationCode(
  email: string,
  timeoutMs = 15_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  const normalized = email.trim().toLowerCase();

  while (Date.now() < deadline) {
    const messages = (await readMailbox()).filter(
      (message) => message.to.trim().toLowerCase() === normalized,
    );
    for (const message of [...messages].reverse()) {
      const code = extractCode(message.text ?? message.html ?? "");
      if (code) return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  throw new Error(
    `No verification code arrived for ${email}. Is the mock Resend server running and the API configured with RESEND_BASE_URL?`,
  );
}

export async function countEmailsTo(email: string): Promise<number> {
  const normalized = email.trim().toLowerCase();
  return (await readMailbox()).filter(
    (message) => message.to.trim().toLowerCase() === normalized,
  ).length;
}
