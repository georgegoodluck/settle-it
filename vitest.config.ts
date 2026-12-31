import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: "tests/setup.ts",
    env: { APP_SECRET: "test-secret-test-secret-test-secret", APP_URL: "https://settle.test" },
    // The deck and rate limits look at the whole database.
    fileParallelism: false,
  },
});
