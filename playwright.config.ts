import { defineConfig, devices } from "@playwright/test";

// Test end-to-end: partono dal browser, su un telefono simulato (375px, mobile first).
// Il sito viene costruito e avviato come in produzione (porta 3100).
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  retries: 0,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3100", trace: "off" },
  projects: [
    { name: "iPhone", use: { ...devices["iPhone 13"], browserName: "chromium", launchOptions: { executablePath: process.env.CHROME_PATH || undefined } } },
    { name: "Android", use: { ...devices["Pixel 7"], launchOptions: { executablePath: process.env.CHROME_PATH || undefined } } },
  ],
  webServer: {
    command: "npm run build && NODE_USE_ENV_PROXY=1 npx next start -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: false, // sempre un sito appena costruito: mai provare per sbaglio una versione vecchia rimasta accesa
    timeout: 300_000,
  },
});
