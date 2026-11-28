import { defineConfig, devices } from "@playwright/test";

try {
  process.loadEnvFile();
} catch {
  // no .env file (e.g. CI): rely on the real environment
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for e2e tests`);
  return value;
}

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm build && pnpm start -p 3100",
    url: "http://localhost:3100",
    // Never reuse a running server: it may be pointed at the dev database.
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      DATABASE_URL: requireEnv("E2E_DATABASE_URL"),
      AUTH_SECRET: requireEnv("AUTH_SECRET"),
      AUTH_TRUST_HOST: "true",
    },
  },
});
