import { expect, test } from "@playwright/test";
import { apiUrl, createMemoByApi, newUser, signUpByApi } from "./helpers";

/**
 * 本文に画像を貼る
 * 画像は本物の API・DB・保存先（Docker のボリューム）に上げる。外部のサービスにはつながない
 */
test("「/」→「画像」で上げた画像が本文に出て、開き直しても残る。本文には画像の ID だけを保存する", async ({ page }) => {
	await signUpByApi(page.request, newUser("画像"));
	const id = await createMemoByApi(page.request, "画像のメモ");
	await page.goto(`/memos/${id}`);
	await page.locator(".bn-editor").waitFor();

	// 画面の一部を撮って、上げる画像にする（PNG）
	const png = await page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 150 } });
	await page.getByRole("textbox", { name: "タイトル", exact: true }).press("Enter");
	await page.keyboard.type("/がぞう");
	await page.getByRole("option", { name: /画像/ }).first().click();
	await page.getByLabel("貼る画像").setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: png });

	const image = page.locator("[data-content-type=memoImage] img");
	await expect(image).toBeVisible();
	await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(300);
	await expect(page.getByText("保存しました")).toBeVisible();

	// 本文の JSON には ID（UUID）だけが入り、URL は入らない
	const memo = await (await page.request.get(`${apiUrl}/articles/${id}`)).json();
	const block = JSON.parse(memo.content).find((item: { type: string }) => item.type === "memoImage");
	expect(Object.keys(block.props)).toEqual(["imageId"]);
	expect(block.props.imageId).toMatch(/^[0-9a-f-]{36}$/);

	await page.reload();
	await expect.poll(() => page.locator("[data-content-type=memoImage] img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(300);
});

test("画像でないファイルは上げられない", async ({ page }) => {
	await signUpByApi(page.request, newUser("画像でない"));
	const id = await createMemoByApi(page.request, "画像でないメモ");
	await page.goto(`/memos/${id}`);
	await page.locator(".bn-editor").waitFor();

	await page.getByRole("textbox", { name: "タイトル", exact: true }).press("Enter");
	await page.keyboard.type("/がぞう");
	await page.getByRole("option", { name: /画像/ }).first().click();
	// 名前と種類は PNG と言い張るが、中身は SVG（スクリプトを書ける）
	await page.getByLabel("貼る画像").setInputFiles({
		name: "evil.png",
		mimeType: "image/png",
		buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'),
	});

	await expect(page.getByText("PNG・JPEG・GIF・WebP の画像だけを貼れます")).toBeVisible();
	await expect(page.locator("[data-content-type=memoImage] img")).toHaveCount(0);
});

test("ほかのユーザーの画像は、ID を知っていても見られない（404）", async ({ browser }) => {
	const owner = await browser.newContext();
	const stranger = await browser.newContext();
	try {
		await signUpByApi(owner.request, newUser("画像の持ち主"));
		await signUpByApi(stranger.request, newUser("画像のほかの人"));
		const png = Buffer.from(
			"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
			"base64",
		);
		const uploaded = await owner.request.post(`${apiUrl}/images`, { data: png, headers: { "Content-Type": "image/png" } });
		expect(uploaded.status()).toBe(201);
		const { id } = await uploaded.json();

		expect((await owner.request.get(`${apiUrl}/images/${id}`)).status()).toBe(200);
		expect((await stranger.request.get(`${apiUrl}/images/${id}`)).status()).toBe(404);
	} finally {
		await owner.close();
		await stranger.close();
	}
});
