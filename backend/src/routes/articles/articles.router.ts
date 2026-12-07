import { createApiRouter } from '../apiRouter.js';
import {
  ArticleParams,
  ArticleResponse,
  CreateArticleBody,
  ListArticlesResponse,
  ReorderArticlesBody,
  UpdateArticleBody,
} from '../../schemas/article.schema.js';
import ArticleService from '../../services/articles/ArticleService.js';

const articleService = new ArticleService();

const { router, route } = createApiRouter({
  basePath: '/articles',
  tag: { name: 'articles', description: 'メモ（ログイン中のユーザーのメモだけを扱う）' },
});

/**
 * 一覧
 */
route(
  {
    method: 'get',
    path: '/',
    summary: '自分のメモの一覧を取得する',
    description: 'サイドバーの並び順で返す。並べ替える前からあるメモは作成日時の新しい順（更新日時の順だと、自動保存のたびに並びが動くため）',
    auth: true,
    request: {},
    response: ListArticlesResponse,
  },
  // サービスは配列を返す。HTTP でどんな形で返すかはルーターが決める
  async (input, { jwtPayload }) => ({ items: await articleService.list(jwtPayload) })
);

/**
 * 1 件取得
 */
route(
  {
    method: 'get',
    path: '/:id',
    summary: '自分のメモを 1 件取得する',
    auth: true,
    request: { params: ArticleParams },
    response: ArticleResponse,
    errors: [404],
  },
  async ({ params }, { jwtPayload }) => articleService.get(jwtPayload, params.id)
);

/**
 * 作成
 */
route(
  {
    method: 'post',
    path: '/',
    summary: 'メモを作成する',
    auth: true,
    request: { body: CreateArticleBody },
    response: ArticleResponse,
    status: 201,
    responseDescription: '作成したメモ',
  },
  async ({ body }, { jwtPayload }) => articleService.create(jwtPayload, body)
);

/**
 * 並べ替え
 * PUT /articles/:id より先に登録する（後にすると、"order" が :id として扱われて 400 になる）
 */
route(
  {
    method: 'put',
    path: '/order',
    summary: '自分のメモを並べ替える',
    description:
      '自分のメモの ID を、上から順にすべて送る。送った ID が自分のメモと一致しない（一部だけ・他人のメモ・一覧が古い）ときは 409 で、何も変えない',
    auth: true,
    request: { body: ReorderArticlesBody },
    response: ListArticlesResponse,
    responseDescription: '並べ替えたあとの一覧',
    errors: [409],
  },
  async ({ body }, { jwtPayload }) => ({ items: await articleService.reorder(jwtPayload, body) })
);

/**
 * 更新
 */
route(
  {
    method: 'put',
    path: '/:id',
    summary: '自分のメモを更新する',
    description: 'タイトルと本文をまるごと置き換える',
    auth: true,
    request: { params: ArticleParams, body: UpdateArticleBody },
    response: ArticleResponse,
    responseDescription: '更新したメモ',
    errors: [404],
  },
  async ({ params, body }, { jwtPayload }) => articleService.update(jwtPayload, params.id, body)
);

/**
 * 削除
 */
route(
  {
    method: 'delete',
    path: '/:id',
    summary: '自分のメモを削除する',
    auth: true,
    request: { params: ArticleParams },
    response: ArticleResponse,
    responseDescription: '削除したメモ',
    errors: [404],
  },
  async ({ params }, { jwtPayload }) => articleService.delete(jwtPayload, params.id)
);

export default router;
