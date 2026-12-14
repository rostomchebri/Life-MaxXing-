import { cleanTestDatabase } from "./db";

export default async function globalTeardown(): Promise<void> {
  await cleanTestDatabase();
}
