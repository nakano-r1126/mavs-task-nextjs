import { type Locator, type Page, expect, test } from "@playwright/test";
import { apiUrl, createMemoByApi, newUser, sidebarMemo, signUpByApi } from "./helpers";

/**
 * サイドバーのドラッグ：メモを階層・セクションをまたいで動かす、セクションを並べ替える
 * 動かしたあとは、API で取り直して保存されたことも確かめる
 */

// 部品をつかんで、(dx, dy) だけ少しずつ動かして離す（dnd-kit は 5px 動かしてからドラッグを始めるので、途中の動きも送る）
const drag = async (page: Page, from: Locator, dx: number, dy: number) => {
	const box = await from.boundingBox();
	if (!box) throw new Error("つかむ部品が見つかりません");
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 2, y + 2, { steps: 2 });
	await page.mouse.move(x + dx, y + dy, { steps: 10 });
	await page.mouse.up();
	// 離したあと、行が新しい位置へすべり込む動きが終わるまで待つ（途中で次の位置を測ると、別の行をつかんでしまう）
	await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
	await page.waitForTimeout(300);
};

const memoById = async (page: Page, id: number) => (await page.request.get(`${apiUrl}/articles/${id}`)).json();

test("メモを右へずらすと、すぐ上のメモの中へ入る。中から出して、別のセクションへも動かせる", async ({ page }) => {
	await signUpByApi(page.request, newUser("ドラッグ"));
	// 新しいメモは一番上に入るので、「動かすメモ」→「親にするメモ」の順に作ると、上から「親にするメモ」「動かすメモ」になる
	const movingId = await createMemoByApi(page.request, "動かすメモ");
	const parentId = await createMemoByApi(page.request, "親にするメモ");
	const section = await (await page.request.post(`${apiUrl}/sections`, { data: { name: "仕事" } })).json();
	await page.goto("/memos");

	// 右へ 2 段ずらす → すぐ上の「親にするメモ」の中へ入る（入れられるのは上の行の 1 段下まで）
	await drag(page, sidebarMemo(page, "動かすメモ"), 30, 0);
	await expect.poll(async () => (await memoById(page, movingId)).parentId).toBe(parentId);
	// 親が開いて、1 段下に見える
	await expect(page.getByRole("button", { name: "「親にするメモ」の中のメモを閉じる" })).toBeVisible();

	// 左へずらすと、中から出て一番上の階層に戻る
	await drag(page, sidebarMemo(page, "動かすメモ"), -30, 0);
	await expect.poll(async () => (await memoById(page, movingId)).parentId).toBeNull();

	// 下の「仕事」の見出しの下まで動かすと、「仕事」のセクションへ入る
	const heading = page.getByRole("heading", { name: "仕事" });
	const from = await sidebarMemo(page, "動かすメモ").boundingBox();
	const to = await heading.boundingBox();
	if (!from || !to) throw new Error("位置が分かりません");
	await drag(page, sidebarMemo(page, "動かすメモ"), 0, to.y + to.height - from.y);
	await expect.poll(async () => (await memoById(page, movingId)).sectionId).toBe(section.id);
	await expect(page.getByRole("region", { name: "仕事" }).getByRole("link", { name: "動かすメモ" })).toBeVisible();

	// 再読み込みしても、その場所のまま
	await page.reload();
	await expect(page.getByRole("region", { name: "仕事" }).getByRole("link", { name: "動かすメモ" })).toBeVisible();
});

test("子メモを一番上より上まで動かすと、一番上の親メモになる。親の下へ戻して右へずらすと、また子メモになる", async ({ page }) => {
	await signUpByApi(page.request, newUser("一番上へのドラッグ"));
	await createMemoByApi(page.request, "下のメモ");
	const parentId = await createMemoByApi(page.request, "親のメモ");
	const child = await (await page.request.post(`${apiUrl}/articles`, { data: { title: "子のメモ", content: [], parentId } })).json();
	await page.goto("/memos");
	await page.getByRole("button", { name: "「親のメモ」の中のメモを開く" }).click();
	const links = page.getByRole("navigation", { name: "メモの一覧" }).getByRole("link");
	await expect(links).toHaveText(["親のメモ", "子のメモ", "下のメモ"]);

	// 「メモ」の見出しに重なるくらい上まで動かす（見出しより上には置けないので、見出しのすぐ下＝一番上に置く）
	const heading = await page.getByRole("heading", { name: "メモ", exact: true }).boundingBox();
	const from = await sidebarMemo(page, "子のメモ").boundingBox();
	if (!heading || !from) throw new Error("位置が分かりません");
	await drag(page, sidebarMemo(page, "子のメモ"), 0, heading.y - from.y);
	await expect.poll(async () => (await memoById(page, child.id)).parentId).toBeNull();
	await expect(links).toHaveText(["子のメモ", "親のメモ", "下のメモ"]);

	// 一番上のメモは、上にメモがないので、右へずらしても子メモにはならない。「親のメモ」の下へ動かしてから右へずらす
	const parent = await sidebarMemo(page, "親のメモ").boundingBox();
	const top = await sidebarMemo(page, "子のメモ").boundingBox();
	if (!parent || !top) throw new Error("位置が分かりません");
	// 下へ動かして「親のメモ」の行に重ねると、「親のメモ」のすぐ下に入る
	await drag(page, sidebarMemo(page, "子のメモ"), 30, parent.y - top.y);
	await expect.poll(async () => (await memoById(page, child.id)).parentId).toBe(parentId);
	await expect(links).toHaveText(["親のメモ", "子のメモ", "下のメモ"]);
});

test("セクションの見出しをドラッグすると、セクションを並べ替えられる", async ({ page }) => {
	await signUpByApi(page.request, newUser("セクションのドラッグ"));
	const first = await (await page.request.post(`${apiUrl}/sections`, { data: { name: "仕事" } })).json();
	const second = await (await page.request.post(`${apiUrl}/sections`, { data: { name: "趣味" } })).json();
	await page.goto("/memos");

	// 下の「趣味」を、上の「仕事」の上へ
	const from = await page.getByRole("heading", { name: "趣味" }).boundingBox();
	const to = await page.getByRole("heading", { name: "仕事" }).boundingBox();
	if (!from || !to) throw new Error("位置が分かりません");
	await drag(page, page.getByRole("button", { name: "趣味", exact: true }), 0, to.y - from.y - 4);

	await expect
		.poll(async () => (await (await page.request.get(`${apiUrl}/sections`)).json()).items.map(({ id }: { id: number }) => id))
		.toEqual([second.id, first.id]);
	const headings = page.getByRole("navigation", { name: "メモの一覧" }).getByRole("heading");
	await expect(headings).toHaveText(["メモ", "趣味", "仕事"]);
});

test("キーボードでも、同じ階層の中で並べ替えられる（Space で持ち上げ、↑ で動かし、Space で置く）", async ({ page }) => {
	await signUpByApi(page.request, newUser("キーボードのドラッグ"));
	await createMemoByApi(page.request, "B");
	await createMemoByApi(page.request, "A");
	await page.goto("/memos");
	const links = page.getByRole("navigation", { name: "メモの一覧" }).getByRole("link");
	await expect(links).toHaveText(["A", "B"]);

	// キーを押したら、画面が変わるのを待ってから次のキーを押す（持ち上がる前・動く前に押すと届かない）
	const announcement = page.locator('[id^="DndLiveRegion"]');
	const rowB = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: "B", exact: true }) });
	await sidebarMemo(page, "B").focus();
	await page.keyboard.press("Space");
	// 持ち上げると、画面を読み上げるソフト向けのお知らせ（dnd-kit が出す）が出る
	await expect(announcement).not.toBeEmpty();
	await page.keyboard.press("ArrowUp");
	// B の行が上へ動く
	await expect(rowB).toHaveAttribute("style", /translate3d\(0px, -/);
	await page.keyboard.press("Space");
	await expect(links).toHaveText(["B", "A"]);
	await page.reload();
	await expect(links).toHaveText(["B", "A"]);
});
