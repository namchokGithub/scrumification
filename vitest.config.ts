import path from "node:path";
import { defineConfig } from "vitest/config";

try {
  process.loadEnvFile();
} catch {
  // no .env file (e.g. CI): rely on the real environment
}

const alias = { "@": path.resolve(__dirname, "src") };

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.int.test.ts"],
          environment: "node",
        },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["src/**/*.int.test.ts"],
          globalSetup: ["tests/integration-setup.ts"],
          fileParallelism: false,
          // Missing TEST_DATABASE_URL is rejected in globalSetup (integration only).
          env: process.env.TEST_DATABASE_URL
            ? { DATABASE_URL: process.env.TEST_DATABASE_URL }
            : {},
        },
      },
    ],
  },
});
