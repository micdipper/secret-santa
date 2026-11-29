import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Test unitari: tutto in tests/unit. Gli e2e (Playwright) e i test del database hanno comandi propri.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: { include: ["tests/unit/**/*.test.ts"], environment: "node" },
});
