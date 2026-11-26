import { defineConfig, devices } from "@playwright/test";

const API_PORT = 3100;
const WEB_PORT = 3101;

// The main flow against the real API + a seeded imdb_web_test database (see e2e/start-api.mjs).
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      name: "api",
      command: "node e2e/start-api.mjs",
      url: `http://localhost:${API_PORT}/genres`,
      env: { E2E_API_PORT: String(API_PORT) },
      timeout: 180_000,
      reuseExistingServer: false,
      stdout: "ignore",
    },
    {
      name: "web",
      command: `pnpm build && pnpm start -p ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}/about`,
      env: { API_URL: `http://localhost:${API_PORT}` },
      timeout: 240_000,
      reuseExistingServer: false,
    },
  ],
});
