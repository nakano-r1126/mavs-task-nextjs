import type { components } from "./api";

// メモへのコメント（バックエンドの OpenAPI から生成した型）
// threadId が null なら「このメモへのコメント」、UUID なら「選択箇所へのコメント」（同じ threadId が、同じ箇所への返信）
export type Comment = components["schemas"]["CommentResponse"];

// GET /articles/:id/comments の出力
export type ListCommentsResponse = components["schemas"]["ListCommentsResponse"];
