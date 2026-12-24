import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3300",
    viewport: { width: 1440, height: 960 },
    // Evidence is kept for failures. Keeping it for every test filled the CI storage allowance.
    trace: "retain-on-failure",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      // Keep the learning-flow tests independent of headless WebGL performance.
      args: ["--disable-webgl"],
    },
  },
  webServer: [
    {
      cwd: "../api",
      command: "uv run --locked python tests/workbench_server.py",
      url: "http://127.0.0.1:3301/api/health",
      gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    },
    {
      command: "npm run build && npm run start -- -H 127.0.0.1 -p 3300",
      url: "http://127.0.0.1:3300",
      timeout: 120_000,
      env: { LEARNINGTO_API_ORIGIN: "http://127.0.0.1:3301", NEXT_TELEMETRY_DISABLED: "1" },
    },
  ],
});
