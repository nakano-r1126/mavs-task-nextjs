import { expect, test } from "@playwright/test";
import { apiUrl, createMemoByApi, newUser, sidebarMemo, signUpByApi } from "./helpers";

/**
 * 他人のメモを読み書き・削除できないこと（このアプリでいちばん守りたいルール）
 * 単体テストでは Prisma をモックにして確かめているので、ここでは本物の DB と Cookie で確かめる
 * ユーザーごとにブラウザの状態（Cookie）を分けるため、ブラウザのコンテキストを 2 つ作る
 */
test("ほかのユーザーのメモは、見ることも書き換えることも消すこともできない（どれも 404）", async ({ browser }) => {
	const owner = await browser.newContext();
	const stranger = await browser.newContext();
	try {
		await signUpByApi(owner.request, newUser("持ち主"));
		await signUpByApi(stranger.request, newUser("ほかの人"));
		const id = await createMemoByApi(owner.request, "持ち主だけのメモ");

		// API に直接送っても 404（403 にしないのは、その ID のメモがあることも分からないようにするため）
		expect((await stranger.request.get(`${apiUrl}/articles/${id}`)).status()).toBe(404);
		expect(
			(await stranger.request.put(`${apiUrl}/articles/${id}`, { data: { title: "書き換え", content: "" } })).status(),
		).toBe(404);
		expect((await stranger.request.delete(`${apiUrl}/articles/${id}`)).status()).toBe(404);

		// 画面でも、URL を直接開いて「見つかりません」になり、サイドバーにも出ない
		const page = await stranger.newPage();
		await page.goto(`/memos/${id}`);
		await expect(page.getByText("メモが見つかりません")).toBeVisible();
		await expect(sidebarMemo(page, "持ち主だけのメモ")).toHaveCount(0);

		// 持ち主のメモは、消えても書き換わってもいない
		const response = await owner.request.get(`${apiUrl}/articles/${id}`);
		expect(response.status()).toBe(200);
		expect((await response.json()).title).toBe("持ち主だけのメモ");
	} finally {
		await owner.close();
		await stranger.close();
	}
});
