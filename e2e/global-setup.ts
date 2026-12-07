/**
 * テストの前の準備：画面を 1 回ずつ開いておく
 * 開発用のサーバー（next dev）は、画面を初めて開いたときにその場でコンパイルするので、1 画面に数十秒かかることがある
 * 先に開いておき、テストの待ち時間を超えて落ちないようにする（テストの中身とは関係ない遅さで落ちないように）
 */
export default async function globalSetup() {
	const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3000";
	for (const path of ["/signin", "/signup", "/memos", "/memos/1", "/settings"]) {
		const response = await fetch(`${baseUrl}${path}`, { signal: AbortSignal.timeout(180_000) }).catch(() => undefined);
		if (!response) {
			throw new Error(`${baseUrl} に接続できません。先に docker compose up でアプリを起動してください`);
		}
	}
}
