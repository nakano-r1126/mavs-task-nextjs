import { type Locator, type Page, expect, test } from "@playwright/test";
import { apiUrl, newUser, signUpByApi } from "../tests/helpers";

/**
 * 画面仕様書（docs/screens/）の「画面イメージ」を撮る
 * 部品の左上に ①② の番号の丸を重ねてから撮り、docs/screens/images/ に PNG で置く（仕様書の「画面項目」の表の No. と対応させる）
 * sample のメモ（見本のデータ）を表示するだけで、書き換えない。設定画面は新しいユーザーで撮る
 */
const out = (name: string) => `../docs/screens/images/${name}.png`;

// 番号の丸を置く。部品の左に余白があれば左の外（縦は真ん中）、なければ部品の左上の角。"right" は部品の右の外
type Item = [number, Locator] | [number, Locator, "right"];
// 画面の左に余白を作る（サイドバーの部品は画面の左の端にあり、番号の丸を外に置けないため）
const makeRoomOnLeft = (page: Page) =>
	page.evaluate(() => {
		document.documentElement.style.paddingLeft = "32px";
	});

const mark = async (page: Page, items: Item[]) => {
	const boxes = [];
	for (const [no, locator, side] of items) {
		const box = await locator.boundingBox();
		if (!box) throw new Error(`No.${no} の部品が見つかりません`);
		const middle = box.y + Math.min(box.height, 40) / 2 - 11;
		if (side === "right") boxes.push({ no, x: box.x + box.width + 16, y: middle + 10 });
		else if (box.x >= 34) boxes.push({ no, x: box.x - 16, y: middle + 10 });
		else boxes.push({ no, x: box.x + 12, y: box.y + 10 });
	}
	await page.evaluate((list) => {
		// 開発用のサーバーが左下に出す「N」の印（Next.js の開発ツール）は、本番の画面にはないので消す
		for (const portal of document.querySelectorAll("nextjs-portal")) portal.remove();
		for (const { no, x, y } of list) {
			const badge = document.createElement("div");
			badge.textContent = String(no);
			Object.assign(badge.style, {
				position: "fixed",
				left: `${Math.max(2, x - 12)}px`,
				top: `${Math.max(2, y - 10)}px`,
				width: "22px",
				height: "22px",
				borderRadius: "9999px",
				background: "#e11d48",
				color: "#fff",
				font: "bold 12px/22px sans-serif",
				textAlign: "center",
				boxShadow: "0 0 0 2px #fff",
				zIndex: "2147483647",
				pointerEvents: "none",
			});
			document.body.appendChild(badge);
		}
	}, boxes);
};

test.use({ viewport: { width: 1280, height: 800 } });

test("サインイン", async ({ page }) => {
	await page.goto("/signin");
	const form = page.locator("form");
	await expect(page.getByLabel("メールアドレス")).toBeVisible();
	await mark(page, [
		[1, page.getByText("メモアプリ").first()],
		[2, page.getByText("サインイン", { exact: true }).first()],
		[3, page.getByLabel("メールアドレス")],
		[4, page.getByLabel("パスワード")],
		[5, form.getByRole("button", { name: "サインイン" })],
		[6, page.getByRole("link", { name: "ユーザー登録" }), "right"],
	]);
	await page.screenshot({ path: out("signin") });
});

test("ユーザー登録", async ({ page }) => {
	await page.goto("/signup");
	await expect(page.getByLabel("ユーザー名")).toBeVisible();
	await mark(page, [
		[1, page.getByText("メモアプリ").first()],
		[2, page.getByText("ユーザー登録", { exact: true }).first()],
		[3, page.getByLabel("ユーザー名")],
		[4, page.getByLabel("メールアドレス")],
		[5, page.getByLabel("パスワード（8 文字以上）")],
		[6, page.getByLabel("パスワード（確認）")],
		[7, page.getByRole("button", { name: "登録する" })],
		[8, page.getByRole("link", { name: "サインイン" }), "right"],
	]);
	await page.screenshot({ path: out("signup") });
});

test("メモ", async ({ page }) => {
	const response = await page.request.post(`${apiUrl}/auth/signin`, {
		data: { email: "sample@test.com", password: "password" },
	});
	expect(response.status()).toBe(200);
	const list = await (await page.request.get(`${apiUrl}/articles`)).json();
	const memo = list.items.find((item: { title: string }) => item.title === "12/8 定例");
	await page.goto(`/memos/${memo.id}`);

	const nav = page.getByRole("navigation", { name: "メモの一覧" });
	await expect(page.getByRole("textbox", { name: "タイトル", exact: true })).toHaveValue("12/8 定例");
	await expect(page.locator(".bn-editor")).toBeVisible();
	await page.mouse.move(0, 0);
	await makeRoomOnLeft(page);
	await mark(page, [
		[1, page.getByText("メモアプリ").first()],
		[2, page.getByRole("button", { name: "新しいメモ" })],
		[3, page.getByRole("searchbox", { name: "メモを検索" })],
		[4, page.getByLabel("検索する範囲")],
		[5, nav.getByRole("heading", { name: "仕事" })],
		[6, nav.getByRole("button", { name: "「プロジェクト A」の中のメモを閉じる" })],
		[7, nav.getByRole("link", { name: "12/8 定例", exact: true })],
		[8, nav.getByRole("button", { name: "「12/8 定例」のメニュー" })],
		[9, nav.getByRole("button", { name: "「12/8 定例」の中にメモを作る" }), "right"],
		[10, page.getByRole("button", { name: "セクションを追加" })],
		[11, page.getByRole("button", { name: /sample@test\.com/ })],
		[12, page.getByRole("navigation", { name: "このメモの場所" })],
		[13, page.getByText(/更新$|保存しました/)],
		[14, page.getByRole("textbox", { name: "タイトル", exact: true })],
		[15, page.locator(".bn-editor")],
	]);
	await page.screenshot({ path: out("memos") });
});

test("メモ（検索）", async ({ page }) => {
	await page.request.post(`${apiUrl}/auth/signin`, { data: { email: "sample@test.com", password: "password" } });
	await page.goto("/memos");
	const box = page.getByRole("searchbox", { name: "メモを検索" });
	await box.fill("かれー");
	const results = page.getByRole("list", { name: "検索の結果" });
	await expect(results.getByRole("link").first()).toBeVisible();
	await makeRoomOnLeft(page);
	await mark(page, [
		[16, page.getByRole("button", { name: "検索の言葉を消す" }), "right"],
		[17, page.getByText(/^\d+ 件$/)],
		[18, results.getByRole("link").first()],
	]);
	await page.screenshot({ path: out("memos-search") });
});

test("設定", async ({ page }) => {
	await signUpByApi(page.request, { ...newUser("設定"), name: "テスト ユーザー" });
	await page.goto("/settings");
	await expect(page.getByLabel("ユーザー名")).not.toHaveValue("");
	await mark(page, [
		[1, page.getByRole("link", { name: "メモに戻る" })],
		[2, page.getByRole("heading", { name: "設定" })],
		[3, page.getByLabel("ユーザー名")],
		[4, page.getByLabel("メールアドレス")],
		[5, page.getByRole("button", { name: "保存する" })],
		[6, page.getByLabel("今のパスワード")],
		[7, page.getByLabel("新しいパスワード（8 文字以上）")],
		[8, page.getByLabel("新しいパスワード（確認）")],
		[9, page.getByRole("button", { name: "パスワードを変更する" })],
	]);
	await page.screenshot({ path: out("settings") });
});
