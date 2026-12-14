import { execFileSync } from "node:child_process";
import { assertDedicatedTestDatabase, cleanTestDatabase, getTestDatabaseUrl } from "./db";

export default async function globalSetup(): Promise<void> {
  const databaseUrl = getTestDatabaseUrl();
  assertDedicatedTestDatabase(databaseUrl);

  execFileSync(
    "pnpm",
    ["--filter", "@life-maxxing/api", "exec", "prisma", "migrate", "deploy"],
    {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "inherit",
    },
  );

  await cleanTestDatabase();
}
