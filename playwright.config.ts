import { defineConfig } from "@playwright/test";

process.env.RELAY_E2E_VAULT ??= crypto.randomUUID();
const baseURL = "http://127.0.0.1:3191";

export default defineConfig({
  // Supplier lifecycle tests mutate the same public catalog read by buyer runs.
  workers: 1,
  globalTeardown: "./tests/cleanup.ts",
  testDir: "./tests/e2e",
  use: { baseURL, trace: "off" },
  projects: [
    ...(process.env.RELAY_FIREFOX
      ? [
          {
            name: "firefox",
            testMatch: /\/restart\.spec\.ts$/,
            use: { browserName: "firefox" as const },
          },
        ]
      : []),
    ...(process.env.RELAY_WEBKIT
      ? [
          {
            name: "webkit",
            testMatch: /\/(intent|supplier|workspace|intelligence|restart)\.spec\.ts$/,
            use: { browserName: "webkit" as const },
          },
        ]
      : []),
    { name: "desktop", use: { viewport: { width: 1440, height: 960 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "pnpm start --hostname 127.0.0.1 --port 3191",
    env: { RELAY_E2E_VAULT: process.env.RELAY_E2E_VAULT, RELAY_TARGET: "test", RELAY_ORIGIN: baseURL },
    url: baseURL,
    timeout: 90_000,
  },
});
