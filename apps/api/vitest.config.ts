import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Integration suites share one dedicated test database and truncate it
    // between tests, so their files must not run in parallel.
    fileParallelism: false,
  },
});
