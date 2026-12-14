import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// Load test env before dynamically importing the module under test.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public";
process.env.SESSION_SECRET = "test-session-secret-change-me-123456";
process.env.WEB_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";
process.env.RESEND_API_KEY = "re_test_key";
process.env.EMAIL_FROM = "Life Maxxing <test@example.com>";
delete process.env.RESEND_BASE_URL;

const resendMock = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: resendMock.send };
  },
}));

const {
  EmailNotConfiguredError,
  EmailSendError,
  isEmailConfigured,
  resetEmailTestOverrides,
  sendEmail,
  setEmailConfiguredForTests,
} = await import("../lib/email.js");

const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

afterAll(() => {
  consoleError.mockRestore();
});

beforeEach(() => {
  resetEmailTestOverrides();
  resendMock.send.mockReset();
  consoleError.mockClear();
});

const message = {
  to: "recipient@example.com",
  subject: "Verify your email",
  html: "<p>Code: 123456</p>",
  text: "Code: 123456",
};

describe("Resend email service", () => {
  it("sends through the Resend SDK and returns the provider id", async () => {
    resendMock.send.mockResolvedValueOnce({ data: { id: "re_123" }, error: null });

    await expect(sendEmail(message)).resolves.toEqual({ id: "re_123" });

    expect(resendMock.send).toHaveBeenCalledTimes(1);
    expect(resendMock.send).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Life Maxxing <test@example.com>",
        to: "recipient@example.com",
        subject: "Verify your email",
        html: "<p>Code: 123456</p>",
        text: "Code: 123456",
      }),
    );
    expect(isEmailConfigured()).toBe(true);
  });

  it("wraps an API-level provider error and never logs the message body", async () => {
    resendMock.send.mockResolvedValueOnce({
      data: null,
      error: { name: "validation_error", message: "Invalid API key" },
    });

    await expect(sendEmail(message)).rejects.toBeInstanceOf(EmailSendError);
    expect(consoleError).toHaveBeenCalled();
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("123456");
  });

  it("wraps a network/transport rejection", async () => {
    resendMock.send.mockRejectedValueOnce(new Error("ECONNREFUSED"));

    await expect(sendEmail(message)).rejects.toBeInstanceOf(EmailSendError);
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("123456");
  });

  it("fails clearly when no API key is configured", async () => {
    setEmailConfiguredForTests(false);
    await expect(sendEmail(message)).rejects.toBeInstanceOf(EmailNotConfiguredError);
    expect(resendMock.send).not.toHaveBeenCalled();
  });

  it("rejects a response that contains neither data nor an error", async () => {
    resendMock.send.mockResolvedValueOnce({ data: null, error: null });
    await expect(sendEmail(message)).rejects.toBeInstanceOf(EmailSendError);
  });

  it("validates the recipient before calling Resend", async () => {
    await expect(sendEmail({ ...message, to: "not-an-email" })).rejects.toThrow();
    expect(resendMock.send).not.toHaveBeenCalled();
  });
});
