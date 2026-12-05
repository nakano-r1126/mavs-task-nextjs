import type { components } from "./api";

// POST /users（ユーザー登録）の入力と出力（バックエンドの OpenAPI から生成した型）
export type SignupRequest = components["schemas"]["CreateUserBody"];
export type SignupResponse = components["schemas"]["CreateUserResponse"];
