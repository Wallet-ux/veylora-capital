import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  use: {
    baseURL: "http://127.0.0.1:" + (process.env.QA_PORT || "3000"),
    channel: process.env.CI ? undefined : "chrome",
    viewport: { width: 1440, height: 960 },
  },
  workers: 1,
  timeout: 180000,
  outputDir: join(tmpdir(), "vc-playwright"),
  reporter: "list",
});
