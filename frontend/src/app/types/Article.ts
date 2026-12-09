import type { components } from "./api";

// メモ（バックエンドの OpenAPI から生成した型）
export type Article = components["schemas"]["ArticleResponse"];

// 本文：ブロックの配列（前にマークダウンで保存したメモは、マークダウンの文字列）
export type ArticleContent = components["schemas"]["ArticleContent"];

// GET /articles の出力
export type ListArticlesResponse = components["schemas"]["ListArticlesResponse"];

// PUT /articles/:id の入力（タイトルと本文。エディターの自動保存で送る）
export type ArticleInput = components["schemas"]["UpdateArticleBody"];
