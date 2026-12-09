import { createApiRouter } from '../apiRouter.js';
import {
  ArticleCommentsParams,
  CommentParams,
  CommentResponse,
  CreateCommentBody,
  ListCommentsResponse,
  UpdateCommentBody,
} from '../../schemas/comment.schema.js';
import CommentService from '../../services/comments/CommentService.js';

const commentService = new CommentService();

// メモの下（/articles/:id/comments）に置く。メモの API と同じ /articles に登録する
const { router, route } = createApiRouter({
  basePath: '/articles',
  tag: {
    name: 'comments',
    description:
      'メモへのコメント。メモ全体へのコメント（threadId が null）と、本文の選択した箇所へのコメント（threadId でまとめる）。今はメモの持ち主だけが使える',
  },
});

/**
 * 一覧
 */
route(
  {
    method: 'get',
    path: '/:id/comments',
    summary: 'メモのコメントの一覧を取得する',
    description: 'メモ全体へのコメントも、選択箇所へのコメントも、書いた順に返す。他人のメモ・ないメモは 404',
    auth: true,
    request: { params: ArticleCommentsParams },
    response: ListCommentsResponse,
    errors: [404],
  },
  async ({ params }, { jwtPayload }) => ({ items: await commentService.list(jwtPayload, params.id) })
);

/**
 * 作成
 */
route(
  {
    method: 'post',
    path: '/:id/comments',
    summary: 'メモにコメントする',
    description:
      'threadId を渡さない（null）とメモ全体へのコメント。UUID を渡すと選択箇所へのコメント（同じ threadId なら返信）。本文の箇所の印（文字の書式）は、画面が本文に書く',
    auth: true,
    request: { params: ArticleCommentsParams, body: CreateCommentBody },
    response: CommentResponse,
    status: 201,
    responseDescription: '作成したコメント',
    errors: [404],
  },
  async ({ params, body }, { jwtPayload }) => commentService.create(jwtPayload, params.id, body)
);

/**
 * 書き直し
 */
route(
  {
    method: 'put',
    path: '/:id/comments/:commentId',
    summary: '自分のコメントを書き直す',
    auth: true,
    request: { params: CommentParams, body: UpdateCommentBody },
    response: CommentResponse,
    responseDescription: '書き直したコメント',
    errors: [404],
  },
  async ({ params, body }, { jwtPayload }) =>
    commentService.update(jwtPayload, params.id, params.commentId, body)
);

/**
 * 削除
 */
route(
  {
    method: 'delete',
    path: '/:id/comments/:commentId',
    summary: '自分のコメントを削除する',
    auth: true,
    request: { params: CommentParams },
    response: CommentResponse,
    responseDescription: '削除したコメント',
    errors: [404],
  },
  async ({ params }, { jwtPayload }) => commentService.delete(jwtPayload, params.id, params.commentId)
);

export default router;
