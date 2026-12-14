import { createServer } from "node:http";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

/**
 * Minimal Resend API stand-in for local end-to-end runs.
 *
 * Start it alongside the API:
 *   pnpm --filter @life-maxxing/api exec tsx ../e2e/mock-resend.ts
 *
 * Point the API at it with RESEND_BASE_URL=http://127.0.0.1:4010 and any
 * non-empty RESEND_API_KEY. Every accepted message is appended to a JSON file
 * so Playwright can read the verification code. This exercises the real Resend
 * SDK without sending real email.
 */
const port = Number(process.env.MOCK_RESEND_PORT ?? 4010);
// Keep the default stable no matter which workspace directory pnpm runs from.
const defaultMailbox = resolve(__dirname, "../test-results/resend-mailbox.json");
const mailboxPath = process.env.MOCK_RESEND_MAILBOX
  ? resolve(process.cwd(), process.env.MOCK_RESEND_MAILBOX)
  : defaultMailbox;

type Message = {
  id: string;
  to: string;
  from: string;
  subject: string;
  html?: string;
  text?: string;
  receivedAt: string;
};

const messages: Message[] = [];
let sequence = 0;

async function persist(): Promise<void> {
  await mkdir(dirname(mailboxPath), { recursive: true });
  const temporary = `${mailboxPath}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify(messages, null, 2), "utf8");
  await rename(temporary, mailboxPath);
}

function sendJson(response: import("node:http").ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

const server = createServer((request, response) => {
  if (request.method === "GET" && request.url === "/health") {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "POST" && request.url?.startsWith("/emails")) {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      void (async () => {
        try {
          const payload = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as {
            to?: string | string[];
            from?: string;
            subject?: string;
            html?: string;
            text?: string;
          };
          sequence += 1;
          const id = `mock-email-${sequence}`;
          const recipients = Array.isArray(payload.to) ? payload.to : [payload.to ?? ""];
          for (const to of recipients) {
            messages.push({
              id,
              to,
              from: payload.from ?? "",
              subject: payload.subject ?? "",
              ...(payload.html !== undefined ? { html: payload.html } : {}),
              ...(payload.text !== undefined ? { text: payload.text } : {}),
              receivedAt: new Date().toISOString(),
            });
          }
          await persist();
          sendJson(response, 200, { id });
        } catch (error) {
          console.error("[mock-resend] failed to process message", error);
          sendJson(response, 500, { name: "internal_error", message: "Mock failure" });
        }
      })();
    });
    return;
  }

  sendJson(response, 404, { name: "not_found", message: "Unknown endpoint" });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`[mock-resend] listening on http://127.0.0.1:${port}`);
  console.log(`[mock-resend] mailbox: ${mailboxPath}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
