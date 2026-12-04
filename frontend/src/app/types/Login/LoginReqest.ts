import type { components } from "../api";

// POST /auth/signin の入力（バックエンドの OpenAPI から生成した型）
export type LoginRequest = components["schemas"]["SigninBody"];
