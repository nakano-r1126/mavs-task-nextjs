import { expect, test } from "@playwright/test";
import { newUser, sidebarMemo, signUpByApi } from "./helpers";

// メモの作成・編集（自動保存）・削除の流れを、本物の DB で確かめる
test.describe("メモ", () => {
	test.beforeEach(async ({ page }) => {
		await signUpByApi(page.request, newUser("メモ"));
	});

	test("新しいメモを作って書くと自動で保存され、再読み込みしても残る", async ({ page }) => {
		await page.goto("/memos");
		await page.getByRole("button", { name: "新しいメモ" }).first().click();
		await expect(page).toHaveURL(/\/memos\/\d+$/);

		// 新しいメモはタイトルにフォーカスがあるので、そのまま打てる。Enter で本文へ移る
		await page.getByLabel("タイトル").fill("E2E のメモ");
		// 本文のエディターは、あとから読み込まれる。読み込まれる前に Enter を押しても本文へ移れないので、出るのを待つ
		await expect(page.locator(".bn-editor")).toBeVisible();
		await page.getByLabel("タイトル").press("Enter");
		await page.keyboard.type("本文の 1 行目");
		await expect(page.getByText("保存しました")).toBeVisible();
		// サイドバーのタイトルも変わる
		await expect(sidebarMemo(page, "E2E のメモ")).toBeVisible();

		// 再読み込みしても、DB から同じ中身が戻る
		await page.reload();
		await expect(page.getByLabel("タイトル")).toHaveValue("E2E のメモ");
		await expect(page.getByText("本文の 1 行目")).toBeVisible();
	});

	test("サイドバーのメニューから削除すると、一覧から消える", async ({ page }) => {
		await page.goto("/memos");
		await page.getByRole("button", { name: "新しいメモ" }).first().click();
		await page.getByLabel("タイトル").fill("消すメモ");
		await expect(page.getByText("保存しました")).toBeVisible();

		await page.getByRole("button", { name: "「消すメモ」のメニュー" }).click();
		await page.getByRole("menuitem", { name: "削除" }).click();
		await page.getByRole("button", { name: "削除する" }).click();

		// 開いていたメモを消したので、何も開いていない画面に戻る
		await expect(page).toHaveURL(/\/memos$/);
		await expect(sidebarMemo(page, "消すメモ")).toHaveCount(0);
		// 再読み込みしても戻ってこない（DB からも消えている）
		await page.reload();
		await expect(page.getByText("メモがありません").first()).toBeVisible();
		await expect(sidebarMemo(page, "消すメモ")).toHaveCount(0);
	});
});
