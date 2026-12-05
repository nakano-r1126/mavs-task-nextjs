import type { components } from "./api";

// エラー時のレスポンス（すべての API で共通。400 のときだけ issues が入る）
export type ApiError = components["schemas"]["ErrorResponse"];
