import { env } from "./env.js";
import { buildApp } from "./build-app.js";
import { getEmailConfigurationStatus } from "./lib/email.js";

const app = await buildApp();

const emailStatus = getEmailConfigurationStatus();
if (!emailStatus.configured) {
  const reason =
    emailStatus.reason === "placeholder_api_key"
      ? "RESEND_API_KEY is still set to the example placeholder"
      : "RESEND_API_KEY is not set";
  app.log.warn(
    `[email] Transactional email is not configured (${reason}). Registration and verification emails will be rejected until a real Resend API key is configured.`,
  );
}

try {
  await app.listen({ port: env.PORT, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

