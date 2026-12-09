import { z } from '../openapi/zod.js';

// コメントを書いた人。画面に出すのはユーザー名だけ（メールアドレスはサインインに使う ID なので出さない）
export const CommentAuthor = z
  .object({
    id: z.number().int().openapi({ example: 1 }),
    name: z.string().openapi({ example: 'sample' }),
  })
  .openapi('CommentAuthor');

// 選択箇所へのコメントのまとまりの ID。画面が作る UUID で、本文の文字の書式（commentThread）にも同じ値を書く
// null ならメモ全体へのコメント
export const CommentThreadId = z
  .uuid('コメントのまとまりの ID（threadId）は UUID で指定してください')
  .nullable()
  .openapi({
    description: '選択箇所へのコメントのまとまり（UUID）。null ならメモ全体へのコメント',
    example: null,
  });

// コメントの基準のスキーマ。入力と出力は、ここから派生させる
export const Comment = z
  .object({
    id: z.number().int().openapi({ example: 1 }),
    articleId: z.number().int().openapi({ example: 1 }),
    threadId: CommentThreadId,
    // DB の列が VARCHAR(2000) なので、2000 文字まで。空のコメントは意味がないので、空白だけも不可
    body: z
      .string('コメントは文字列で入力してください')
      .trim()
      .min(1, 'コメントを入力してください')
      .max(2000, 'コメントは 2000 文字以内で入力してください')
      .openapi({ example: '来週の会議で確認する' }),
    author: CommentAuthor,
    createdAt: z.iso.datetime().openapi({ example: '2026-12-09T10:00:00.000Z' }),
    updatedAt: z.iso.datetime().openapi({ example: '2026-12-09T10:00:00.000Z' }),
  })
  .openapi('Comment');

// URL の /:id（メモの ID）。文字列で届くので数値にする
export const ArticleCommentsParams = z
  .object({
    id: z.coerce
      .number('メモの ID は数値で指定してください')
      .int('メモの ID は整数で指定してください')
      .positive('メモの ID は 1 以上で指定してください')
      .openapi({ example: 1 }),
  })
  .openapi('ArticleCommentsParams');

// URL の /:id/comments/:commentId
export const CommentParams = ArticleCommentsParams.extend({
  commentId: z.coerce
    .number('コメントの ID は数値で指定してください')
    .int('コメントの ID は整数で指定してください')
    .positive('コメントの ID は 1 以上で指定してください')
    .openapi({ example: 1 }),
}).openapi('CommentParams');

// POST /articles/:id/comments の入力。書いた人・日時はクライアントに決めさせない
export const CreateCommentBody = Comment.pick({ body: true })
  .extend({ threadId: CommentThreadId.default(null) })
  .openapi('CreateCommentBody');

// PUT /articles/:id/comments/:commentId の入力（本文だけを書き直す。メモ全体か選択箇所かは変えない）
export const UpdateCommentBody = Comment.pick({ body: true }).openapi('UpdateCommentBody');

// コメント 1 件の出力
export const CommentResponse = Comment.openapi('CommentResponse');

// GET /articles/:id/comments の出力（書いた順）
export const ListCommentsResponse = z
  .object({
    items: z.array(CommentResponse),
  })
  .openapi('ListCommentsResponse');

// サービスで使う型（スキーマから作る。手で書かない）
export type CreateCommentInput = z.output<typeof CreateCommentBody>;
export type UpdateCommentInput = z.output<typeof UpdateCommentBody>;
export type CommentData = z.input<typeof CommentResponse>;
