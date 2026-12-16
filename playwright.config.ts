import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3191";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL, trace: "off" },
  projects: [
    ...(process.env.RELAY_WEBKIT
      ? [{ name: "webkit", testMatch: "**/intent.spec.ts", use: { browserName: "webkit" as const } }]
      : []),
    { name: "desktop", use: { viewport: { width: 1440, height: 960 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "pnpm start --hostname 127.0.0.1 --port 3191",
    env: { RELAY_TARGET: "test", RELAY_ORIGIN: baseURL },
    url: baseURL,
    timeout: 90_000,
  },
});
