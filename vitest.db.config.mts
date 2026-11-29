import { defineConfig } from "vitest/config";

// Test del database: partono da un Postgres locale usa-e-getta (tests/db/avvia-db.sh).
export default defineConfig({
  test: {
    include: ["tests/db/**/*.test.ts"],
    environment: "node",
    globalSetup: ["tests/db/avvia.ts"],
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
