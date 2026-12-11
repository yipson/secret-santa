import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Las pruebas de integración usan la BD real: se ejecutan aparte (npm run test:integration).
    exclude: process.env.INTEGRATION ? [] : ["**/*.integration.test.ts", "node_modules/**"],
  },
});
