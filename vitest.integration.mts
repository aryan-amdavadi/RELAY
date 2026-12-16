import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: {
    alias: { "server-only": fileURLToPath(new URL("./tests/integration/server.ts", import.meta.url)) },
  },
  test: { include: ["tests/integration/**/*.test.ts"], fileParallelism: false, testTimeout: 20000 },
});
