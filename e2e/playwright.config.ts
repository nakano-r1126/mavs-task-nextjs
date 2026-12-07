import { defineConfig, devices } from "@playwright/test";

/**
 * E2E テストの設定
 * Docker で動かしているアプリ（画面 http://localhost:3000、API http://localhost:3001）に、本物のブラウザでつなぐ
 * テストの前に `docker compose up` でアプリを起動しておく（ここではサーバーを起動しない）
 */
export default defineConfig({
	testDir: "./tests",
	// テストの前に、画面を 1 回ずつ開いてコンパイルを済ませておく
	globalSetup: "./global-setup.ts",
	// 1 つずつ順番に動かす（開発用のサーバーは、初めて開く画面を作るのに時間がかかるため）
	workers: 1,
	fullyParallel: false,
	// 開発用のサーバーは遅いことがあるので、待つ時間を長めにする
	timeout: 60_000,
	expect: { timeout: 15_000 },
	reporter: [["list"], ["html", { open: "never" }]],
	use: {
		baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
		// 通ったテストも、最後の画面のスクリーンショットと、操作の記録（トレース。1 つ 1 つの操作の前後の画面を再生できる）を残す
		// HTML のレポート（npm run report）で、どの画面で何を確かめたかを見られるようにするため（ローカルで動かすだけなので、残しても困らない）
		trace: "on",
		screenshot: "on",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
