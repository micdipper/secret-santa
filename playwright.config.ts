import { defineConfig, devices } from "@playwright/test";

// Test end-to-end: partono dal browser, su un telefono simulato (375px, mobile first).
// Il sito viene costruito e avviato come in produzione (porta 3100).
const STUB = "http://localhost:54399";
// chiave pubblica VAPID di prova (solo per i test: la vera sta nelle impostazioni di Vercel)
const VAPID = "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";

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
  // Due server: il finto Supabase (per quello che il server di Next chiede prima di mostrare le pagine del gruppo)
  // e il sito, costruito da capo e puntato sul finto Supabase.
  webServer: [
    { command: "node tests/e2e/stub-supabase.mjs", url: "http://localhost:54399/__stub/salute", reuseExistingServer: false, timeout: 30_000 },
    {
      command: `NEXT_PUBLIC_VAPID_PUBLIC_KEY=${VAPID} NEXT_PUBLIC_SUPABASE_URL=${STUB} npm run build && NEXT_PUBLIC_SUPABASE_URL=${STUB} npx next start -p 3100`,
      url: "http://localhost:3100",
      reuseExistingServer: false, // sempre un sito appena costruito: mai provare per sbaglio una versione vecchia rimasta accesa
      timeout: 300_000,
    },
  ],
});
