import { expect, test } from "@playwright/test";
import { createMemoByApi, newUser, signUpByApi } from "./helpers";

// ログインまわりの画面の流れ（登録 → ログアウト → サインイン）
test.describe("ログイン", () => {
	test("ログインしていなければ、メモの画面からサインイン画面へ移る", async ({ page }) => {
		await page.goto("/memos");
		await expect(page).toHaveURL(/\/signin/);
	});

	test("登録するとメモの画面へ移り、ログアウトしてからサインインし直せる", async ({ page }) => {
		const user = newUser("登録");

		// ユーザー登録（登録したらそのままログインした状態になる）
		await page.goto("/signup");
		await page.getByLabel("ユーザー名").fill(user.name);
		await page.getByLabel("メールアドレス").fill(user.email);
		await page.getByLabel("パスワード（8 文字以上）").fill(user.password);
		await page.getByLabel("パスワード（確認）").fill(user.password);
		await page.getByRole("button", { name: "登録する" }).click();
		await expect(page).toHaveURL(/\/memos$/);
		await expect(page.getByText(user.email)).toBeVisible();

		// ログアウト（サイドバーの下のユーザーのメニューから）
		await page.getByRole("button", { name: user.name }).click();
		await page.getByRole("menuitem", { name: "ログアウト" }).click();
		await expect(page).toHaveURL(/\/signin/);

		// ログアウトしたら、メモの画面は開けない（Cookie が消えている）
		await page.goto("/memos");
		await expect(page).toHaveURL(/\/signin/);

		// サインイン
		await page.getByLabel("メールアドレス").fill(user.email);
		await page.getByLabel("パスワード").fill(user.password);
		await page.getByRole("button", { name: "サインイン" }).click();
		await expect(page).toHaveURL(/\/memos$/);

		// 再読み込みしてもログインが続く（Cookie で GET /users/me を確かめ直す）
		await page.reload();
		await expect(page.getByText(user.email)).toBeVisible();
	});

	test("メモを開いている間にログインが切れたら、期限切れと出してサインイン画面へ移る", async ({ page, context }) => {
		await signUpByApi(page.request, newUser("期限切れ"));
		const id = await createMemoByApi(page.request, "期限切れの確認");
		await page.goto(`/memos/${id}`);
		await expect(page.getByLabel("タイトル")).toHaveValue("期限切れの確認");
		// コメントの読み込みも終わってから切る（読み込みの途中で切れると、「新しいメモ」を押す前にサインイン画面へ移ることがある）
		await expect(page.getByRole("region", { name: "このメモへのコメント" })).toContainText("0 件");

		// 有効期限が切れたかわりに、Cookie を消す（1 時間待たずに、API が 401 を返す状態にする）
		await context.clearCookies();
		await page.getByRole("button", { name: "新しいメモ" }).click();

		// 401 を受けて、サインイン画面へ移り、期限が切れたことを伝える（読み込み中のまま止まらない）
		await expect(page).toHaveURL(/\/signin\?expired=1/);
		await expect(page.getByText("ログインの有効期限が切れました")).toBeVisible();
		// 前の画面の「エラーが発生しました」の通知は消える（期限切れの表示だけにする）
		await expect(page.getByText("エラーが発生しました")).toHaveCount(0);
	});

	test("パスワードが違えばサインインできず、エラーを出す", async ({ page }) => {
		await page.goto("/signin");
		await page.getByLabel("メールアドレス").fill("sample@test.com");
		await page.getByLabel("パスワード").fill("wrong-password");
		await page.getByRole("button", { name: "サインイン" }).click();
		await expect(page.getByRole("alert")).toBeVisible();
		await expect(page).toHaveURL(/\/signin/);
	});
});
