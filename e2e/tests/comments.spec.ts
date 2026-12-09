import { expect, test } from "@playwright/test";
import { apiUrl, createMemoByApi, newUser, signUpByApi } from "./helpers";

// メモへのコメント（このメモへのコメント・選択箇所へのコメント）を、本物の DB で確かめる
test.describe("コメント", () => {
	test("このメモへのコメントを書くと、ユーザー名と一緒に本文の下に出る。書き直し・削除もできる", async ({ page }) => {
		const user = newUser("コメント");
		await signUpByApi(page.request, user);
		const id = await createMemoByApi(page.request, "コメントするメモ");
		await page.goto(`/memos/${id}`);

		const section = page.getByRole("region", { name: "このメモへのコメント" });
		await section.getByLabel("このメモにコメントする（⌘＋Enter で送信）").fill("全体的に順調");
		await section.getByRole("button", { name: "コメントする" }).click();

		const comment = section.getByRole("article", { name: `${user.name} のコメント` });
		await expect(comment).toContainText("全体的に順調");
		await expect(section).toContainText("1 件");

		// 再読み込みしても、DB から戻る
		await page.reload();
		await expect(comment).toContainText("全体的に順調");

		// 書き直す
		await comment.hover();
		await comment.getByRole("button", { name: "編集" }).click();
		await comment.getByLabel("コメントを書き直す").fill("来週に持ち越し");
		await comment.getByRole("button", { name: "保存" }).click();
		await expect(comment).toContainText("来週に持ち越し");
		await expect(comment).toContainText("（編集済み）");

		// 削除する
		await comment.hover();
		await comment.getByRole("button", { name: "削除" }).click();
		await comment.getByRole("button", { name: "削除する" }).click();
		await expect(comment).toHaveCount(0);
		await expect(section).toContainText("0 件");
	});

	test("本文の文字を選んでコメントすると、その文字に印が付き、押すと吹き出しで出る。最後のコメントを消すと印も消える", async ({
		page,
	}) => {
		await signUpByApi(page.request, newUser("選択箇所"));
		const response = await page.request.post(`${apiUrl}/articles`, {
			data: {
				title: "選択箇所のメモ",
				content: [{ type: "paragraph", content: [{ type: "text", text: "会議の日を決める", styles: {} }] }],
			},
		});
		const { id } = await response.json();
		await page.goto(`/memos/${id}`);

		// 「会議」の 2 文字を選ぶ（行の頭から Shift＋→ を 2 回）
		// 行の頭へは ← で戻す（Home キーは、Mac では行の頭へ移らないため）
		await page.getByText("会議の日を決める").click();
		for (let i = 0; i < "会議の日を決める".length; i++) await page.keyboard.press("ArrowLeft");
		await page.keyboard.press("Shift+ArrowRight");
		await page.keyboard.press("Shift+ArrowRight");
		await page.getByRole("button", { name: "コメント", exact: true }).click();

		const popover = page.getByRole("dialog", { name: "選択箇所へのコメント" });
		await popover.getByLabel("選んだ箇所にコメントする（⌘＋Enter で送信）").fill("日にちを確認する");
		await popover.getByRole("button", { name: "コメントする" }).click();

		// 選んだ文字に印が付き、自動で保存される
		const mark = page.locator("[data-thread-id]");
		await expect(mark).toHaveText("会議");
		await expect(page.getByText("保存しました")).toBeVisible();

		// 本文（JSONB）の印と、コメントの threadId が同じ
		const threadId = await mark.getAttribute("data-thread-id");
		const memo = await (await page.request.get(`${apiUrl}/articles/${id}`)).json();
		expect(JSON.stringify(memo.content)).toContain(`"commentThread":"${threadId}"`);
		const { items } = await (await page.request.get(`${apiUrl}/articles/${id}/comments`)).json();
		expect(items).toEqual([expect.objectContaining({ threadId, body: "日にちを確認する" })]);

		// 再読み込みしても印は残り、押すと吹き出しが開く。返信できる
		await page.reload();
		await mark.click();
		await expect(popover).toContainText("日にちを確認する");
		await popover.getByLabel("返信する（⌘＋Enter で送信）").fill("12/15 に決定");
		await popover.getByRole("button", { name: "返信" }).click();
		await expect(popover.getByRole("article")).toHaveCount(2);

		// 選択箇所へのコメントは、本文の下の「このメモへのコメント」には出ない
		await expect(page.getByRole("region", { name: "このメモへのコメント" })).toContainText("0 件");

		// 2 件とも消すと、吹き出しが閉じ、本文の印も消える
		for (let i = 0; i < 2; i++) {
			const first = popover.getByRole("article").first();
			await first.hover();
			await first.getByRole("button", { name: "削除" }).click();
			await first.getByRole("button", { name: "削除する" }).click();
		}
		await expect(popover).toHaveCount(0);
		await expect(mark).toHaveCount(0);
		await expect(page.getByText("会議の日を決める")).toBeVisible();
	});

	test("ほかのユーザーのメモのコメントは、読むことも書くこともできない（どれも 404）", async ({ browser }) => {
		const owner = await browser.newContext();
		const stranger = await browser.newContext();
		try {
			await signUpByApi(owner.request, newUser("持ち主"));
			await signUpByApi(stranger.request, newUser("ほかの人"));
			const id = await createMemoByApi(owner.request, "持ち主だけのメモ");
			const created = await owner.request.post(`${apiUrl}/articles/${id}/comments`, { data: { body: "持ち主のコメント" } });
			const { id: commentId } = await created.json();

			expect((await stranger.request.get(`${apiUrl}/articles/${id}/comments`)).status()).toBe(404);
			expect((await stranger.request.post(`${apiUrl}/articles/${id}/comments`, { data: { body: "割り込み" } })).status()).toBe(
				404,
			);
			expect(
				(await stranger.request.put(`${apiUrl}/articles/${id}/comments/${commentId}`, { data: { body: "書き換え" } })).status(),
			).toBe(404);
			expect((await stranger.request.delete(`${apiUrl}/articles/${id}/comments/${commentId}`)).status()).toBe(404);

			// 持ち主のコメントは、そのまま残っている
			const { items } = await (await owner.request.get(`${apiUrl}/articles/${id}/comments`)).json();
			expect(items).toEqual([expect.objectContaining({ id: commentId, body: "持ち主のコメント" })]);
		} finally {
			await owner.close();
			await stranger.close();
		}
	});
});
