import { type APIRequestContext, expect, test } from "@playwright/test";
import { apiUrl, newUser, signUpByApi } from "./helpers";

// API で作り、本文はブロックの JSON（画面で書いたときと同じ形）で入れる
const post = async (request: APIRequestContext, path: string, data: object) => {
	const response = await request.post(`${apiUrl}${path}`, { data });
	expect(response.status()).toBe(201);
	const { id } = await response.json();
	return Number(id);
};
const blocks = (text: string) => JSON.stringify([{ type: "paragraph", props: { textColor: "red" }, content: text }]);

// サイドバーの検索：すべてのメモ・セクションの中から探し、結果から開ける
test.describe("検索", () => {
	test.beforeEach(async ({ page }) => {
		await signUpByApi(page.request, newUser("検索"));
		const work = await post(page.request, "/sections", { name: "仕事" });
		const meeting = await post(page.request, "/articles", { title: "会議メモ", content: blocks("予算を確認する"), sectionId: work });
		await post(page.request, "/articles", { title: "予算表", content: blocks("今月の分"), parentId: meeting });
		await post(page.request, "/articles", { title: "買い物", content: blocks("予算は 3000 円") });
	});

	test("すべてのメモから探すと、タイトルに当たったメモが先に出て、押すと開く", async ({ page }) => {
		await page.goto("/memos");
		const box = page.getByRole("searchbox", { name: "メモを検索" });
		await box.fill("予算");

		const results = page.getByRole("list", { name: "検索の結果" }).getByRole("link");
		await expect(results).toHaveCount(3);
		// タイトルに当たった「予算表」が一番上。どこにあるか（セクション / 親）も出る
		await expect(results.first()).toContainText("予算表");
		await expect(results.first()).toContainText("仕事 / 会議メモ");

		await results.first().click();
		await expect(page).toHaveURL(/\/memos\/\d+$/);
		await expect(page.getByRole("textbox", { name: "タイトル", exact: true })).toHaveValue("予算表");
		// 開いても結果は残る。Esc で消すと、メモの木に戻る
		await expect(results).toHaveCount(3);
		await box.press("Escape");
		await expect(page.getByRole("list", { name: "検索の結果" })).toHaveCount(0);
	});

	test("セクションの中だけを探せる。JSON の形を表す言葉には当たらない", async ({ page }) => {
		await page.goto("/memos");
		const box = page.getByRole("searchbox", { name: "メモを検索" });
		const results = page.getByRole("list", { name: "検索の結果" }).getByRole("link");

		// 見出しの「…」から、そのセクションの中を探す
		await page.getByRole("heading", { name: "仕事" }).hover();
		await page.getByRole("button", { name: "セクション「仕事」のメニュー" }).click();
		await page.getByRole("menuitem", { name: "このセクション内を検索" }).click();
		await expect(box).toBeFocused();
		await page.keyboard.type("予算");
		// 「買い物」（「メモ」の中）は出ない。中のメモ（予算表）は出る
		await expect(results).toHaveCount(2);
		await expect(results.filter({ hasText: "買い物" })).toHaveCount(0);

		// 本文の JSON の "paragraph" や色の "red" では見つからない
		await page.getByLabel("検索する範囲").selectOption("all");
		for (const word of ["paragraph", "red"]) {
			await box.fill(word);
			await expect(page.getByText("見つかりませんでした")).toBeVisible();
		}
	});

	test("カタカナとひらがなを区別せずに探せる。当たったところは元の文字のまま色が付く", async ({ page }) => {
		await post(page.request, "/articles", { title: "コーヒー豆", content: blocks("ﾏﾝﾃﾞﾘﾝを買う") });
		await page.goto("/memos");
		const box = page.getByRole("searchbox", { name: "メモを検索" });
		const results = page.getByRole("list", { name: "検索の結果" }).getByRole("link");

		// ひらがなで、カタカナのタイトルに当たる
		await box.fill("こーひー");
		await expect(results).toHaveCount(1);
		await expect(results.first().locator("mark")).toHaveText("コーヒー");

		// ひらがなで、半角のカタカナの本文に当たる
		await box.fill("まんでりん");
		await expect(results).toHaveCount(1);
		await expect(results.first().locator("mark")).toHaveText("ﾏﾝﾃﾞﾘﾝ");

		// 空白（全角でも）で区切ると、すべての言葉を含むメモだけが出る
		await box.fill("こーひー　まんでりん");
		await expect(results).toHaveCount(1);
		await box.fill("こーひー 予算");
		await expect(page.getByText("見つかりませんでした")).toBeVisible();
	});
});
