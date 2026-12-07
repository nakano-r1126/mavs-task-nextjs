import type { components } from "./api";

// 設定ページで送る入力（バックエンドの OpenAPI から生成した型）
// PUT /users/me（ユーザー名・メールアドレスの変更）
export type UpdateProfileRequest = components["schemas"]["UpdateProfileBody"];
// PUT /users/me/password（パスワードの変更）
export type ChangePasswordRequest = components["schemas"]["ChangePasswordBody"];
