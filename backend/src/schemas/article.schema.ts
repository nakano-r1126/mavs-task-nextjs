import { z } from '../openapi/zod.js';

// メモの基準のスキーマ。入力と出力は、ここから派生させる
export const Article = z
  .object({
    id: z.number().int().openapi({ example: 1 }),
    // DB の列が VARCHAR(255) なので、255 文字まで
    // 空でもよい（「新しいメモ」を押した瞬間に、タイトルなしでメモを作るため。画面では「無題」と表示する）
    title: z
      .string('タイトルは文字列で入力してください')
      .trim()
      .max(255, 'タイトルは 255 文字以内で入力してください')
      .openapi({ example: '買い物リスト' }),
    // 本文は空でもよい
    content: z
      .string('本文は文字列で入力してください')
      .openapi({ description: '本文（マークダウン。画面のブロックのエディターが書き出す）', example: '# 買い物\n\n* [ ] 牛乳\n* [x] 卵' }),
    createdAt: z.iso.datetime().openapi({ example: '2026-12-04T10:00:00.000Z' }),
    updatedAt: z.iso.datetime().openapi({ example: '2026-12-04T10:00:00.000Z' }),
  })
  .openapi('Article');

// URL の /:id。文字列で届くので数値にする
export const ArticleParams = z
  .object({
    id: z.coerce
      .number('メモの ID は数値で指定してください')
      .int('メモの ID は整数で指定してください')
      .positive('メモの ID は 1 以上で指定してください')
      .openapi({ example: 1 }),
  })
  .openapi('ArticleParams');

// POST /articles の入力。id や作成日時はクライアントに決めさせない
export const CreateArticleBody = Article.pick({ title: true, content: true }).openapi('CreateArticleBody');

// PUT /articles/:id の入力（タイトルと本文をまるごと置き換える）
export const UpdateArticleBody = Article.pick({ title: true, content: true }).openapi('UpdateArticleBody');

// PUT /articles/order の入力（サイドバーでドラッグしたあとの並び順）
// 自分のメモの ID を、上から順にすべて送る。一部だけ・他人のメモ・古い一覧のときは 409（サービスで確かめる）
export const ReorderArticlesBody = z
  .object({
    ids: z
      .array(
        z
          .number('メモの ID は数値で指定してください')
          .int('メモの ID は整数で指定してください')
          .positive('メモの ID は 1 以上で指定してください'),
        '並び順はメモの ID の配列で指定してください'
      )
      .max(1000, 'メモは 1000 件までしか並べ替えられません')
      .refine((ids) => new Set(ids).size === ids.length, '同じメモの ID が 2 回以上入っています')
      .openapi({ description: '自分のメモの ID を、上から順にすべて並べたもの', example: [3, 1, 2] }),
  })
  .openapi('ReorderArticlesBody');

// メモ 1 件の出力
export const ArticleResponse = Article.openapi('ArticleResponse');

// GET /articles・PUT /articles/order の出力（サイドバーの並び順。並べ替える前からあるメモは作成日時の新しい順）
// 一覧は配列をオブジェクトで包んで返す（あとで件数やページ分けの情報を足しても、items を読む側が壊れないように）
export const ListArticlesResponse = z
  .object({
    items: z.array(ArticleResponse),
  })
  .openapi('ListArticlesResponse');

// サービスで使う型（スキーマから作る。手で書かない）
export type ArticleInput = z.output<typeof CreateArticleBody>;
export type ReorderInput = z.output<typeof ReorderArticlesBody>;
export type ArticleData = z.input<typeof ArticleResponse>;
