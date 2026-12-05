import type { components } from "./api";

// ログイン中のユーザー（GET /users/me の出力。バックエンドの OpenAPI から生成した型）
export type User = components["schemas"]["UserResponse"];
