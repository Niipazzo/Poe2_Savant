import { defineConfig } from "vitest/config";
const config = defineConfig({
  base: "./",
  test: { include: ["test/**/*.test.ts"], restoreMocks: true },
});
export { config as default };
