import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const url = `http://localhost:${PORT}`;

/** Drives a production build. Run `pnpm build` and `pnpm db:migrate` first. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL: url },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] }, grep: /@phone/ },
  ],
  webServer: {
    command: `node --env-file-if-exists=.env node_modules/next/dist/bin/next start -p ${PORT}`,
    url,
    env: { APP_URL: url },
    reuseExistingServer: false,
  },
});
