import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // consistency.test.ts reads it; other styles stay empty in tests
    css: { include: [/src\/index\.css/] }, include: ["src/**/*.test.ts"] },
});
