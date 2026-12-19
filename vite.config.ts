import { defineConfig } from "vitest/config";
const config = defineConfig({
  base: "./",
  build: { rollupOptions: { input: "studio.html" } },
  test: { include: ["test/**/*.test.ts"], restoreMocks: true },
});
export { config as default };
