import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    // The default thread/fork pools crash on Node 25 ("reading 'config'"); vmThreads works everywhere.
    pool: "vmThreads",
  },
});
