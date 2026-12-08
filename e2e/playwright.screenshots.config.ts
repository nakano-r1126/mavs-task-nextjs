import { defineConfig, devices } from "@playwright/test";

/**
 * 画面仕様書の「画面イメージ」を撮る設定（npm run screenshots）。テスト（npm test）とは別に動かす
 * Docker で動かしているアプリにつなぐ。撮った PNG は docs/screens/images/ に置く
 */
export default defineConfig({
	testDir: "./screenshots",
	globalSetup: "./global-setup.ts",
	workers: 1,
	timeout: 60_000,
	expect: { timeout: 15_000 },
	reporter: "list",
	use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000" },
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
