import { type APIRequestContext, type Page, expect } from "@playwright/test";

// API の場所（画面からではなく、API に直接リクエストを送るときに使う）
export const apiUrl = process.env.E2E_API_URL ?? "http://localhost:3001";

export type TestUser = { name: string; email: string; password: string };

/**
 * テストのたびに新しいユーザーを使う（sample などの既存のデータを書き換えない。何度実行しても同じ結果になる）
 * メールアドレスは、時刻と乱数でほかと重ならないようにする
 */
export const newUser = (label: string): TestUser => {
	const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
	return { name: `E2E ${label}`, email: `e2e-${id}@test.com`, password: "e2e-password" };
};

/**
 * API でユーザーを登録する（Cookie がこのブラウザに入るので、そのままログインした状態になる）
 * 画面の登録の流れは auth.spec.ts で確かめるので、ほかのテストではこちらを使って速くする
 */
export const signUpByApi = async (request: APIRequestContext, user: TestUser) => {
	const response = await request.post(`${apiUrl}/users`, { data: user });
	expect(response.status()).toBe(201);
};

// メモを API で作り、ID を返す
export const createMemoByApi = async (request: APIRequestContext, title: string) => {
	const response = await request.post(`${apiUrl}/articles`, { data: { title, content: "" } });
	expect(response.status()).toBe(201);
	const { id } = await response.json();
	return Number(id);
};

// サイドバーのメモのリンク
export const sidebarMemo = (page: Page, title: string) =>
	page.getByRole("navigation", { name: "メモの一覧" }).getByRole("link", { name: title, exact: true });
