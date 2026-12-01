import { defineConfig, devices } from "@playwright/test";

/**
 * E2E contra o app de produção local (`pnpm build && pnpm start`) + Supabase local.
 * Use PW_CHROME_PATH para apontar um Chrome/Chromium já instalado quando o download do Playwright não for possível.
 */
const executablePath = process.env.PW_CHROME_PATH || undefined;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "pt-BR",
    timezoneId: "America/Manaus",
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions: executablePath ? { executablePath } : undefined } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions: executablePath ? { executablePath } : undefined } },
  ],
  webServer: {
    command: "pnpm start --port 3000",
    url: "http://localhost:3000/api/health",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
