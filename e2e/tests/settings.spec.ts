import { expect, test } from "@playwright/test";
import { newUser, signUpByApi } from "./helpers";

// 設定画面：ユーザー名を変えるとサイドバーにも出る。メールアドレスは表示だけ
test("設定でユーザー名を変えると、サイドバーの名前も変わる。メールアドレスは変えられない", async ({ page }) => {
	const user = newUser("設定");
	await signUpByApi(page.request, user);

	await page.goto("/settings");
	await expect(page.getByLabel("メールアドレス")).toHaveValue(user.email);
	await expect(page.getByLabel("メールアドレス")).toBeDisabled();

	await page.getByLabel("ユーザー名").fill("E2E 新しい名前");
	await page.getByRole("button", { name: "保存する" }).click();
	await expect(page.getByText("プロフィールを保存しました")).toBeVisible();

	await page.getByRole("link", { name: "メモに戻る" }).click();
	await expect(page.getByRole("button", { name: "E2E 新しい名前" })).toBeVisible();
});
