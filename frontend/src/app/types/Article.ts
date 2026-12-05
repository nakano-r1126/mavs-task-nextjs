import type { components } from "./api";

// メモ（バックエンドの OpenAPI から生成した型）
export type Article = components["schemas"]["ArticleResponse"];

// GET /articles の出力
export type ListArticlesResponse = components["schemas"]["ListArticlesResponse"];

// POST /articles・PUT /articles/:id の入力（タイトルと本文）
export type ArticleInput = components["schemas"]["CreateArticleBody"];
