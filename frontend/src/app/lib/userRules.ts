/**
 * ユーザーの入力欄のチェック（react-hook-form の register に渡す）
 * ユーザー登録と設定ページで同じルールにする。内容と文言は、API のスキーマ（backend/src/schemas/user.schema.ts）と同じにする
 * 画面でも先に確かめるのは、送る前にその場でエラーを出すため（最後に確かめるのは API）
 */

export const nameRules = {
	validate: (value: string) => {
		const name = value.trim();
		if (!name) return "ユーザー名を入力してください";
		if (name.length > 50) return "ユーザー名は 50 文字以内で入力してください";
		return true;
	},
};

export const emailRules = {
	required: "メールアドレスの形式が正しくありません",
	pattern: {
		value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
		message: "メールアドレスの形式が正しくありません",
	},
	maxLength: { value: 255, message: "メールアドレスは 255 文字以内で入力してください" },
};

export const passwordRules = {
	// minLength は空のときはチェックしないので、空も同じ文言でエラーにする
	required: "パスワードは 8 文字以上で入力してください",
	minLength: { value: 8, message: "パスワードは 8 文字以上で入力してください" },
	// bcrypt は先頭の 72 バイトしか使わないので、API と同じくバイト数で数える
	validate: (value: string) =>
		new TextEncoder().encode(value).length <= 72 ||
		"パスワードは 72 バイト以内（半角なら 72 文字以内）で入力してください",
};
