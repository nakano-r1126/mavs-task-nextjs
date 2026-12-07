import { createApiRouter } from '../apiRouter.js';
import {
  ArticleParams,
  ArticleResponse,
  CreateArticleBody,
  ListArticlesResponse,
  MoveArticleBody,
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
    description:
      '階層に関係なく、自分のメモをすべてサイドバーの並び順（同じ親の中の順番）で返す。木の形には、parentId で同じ親の子を集めて組み立てる。並べ替える前からあるメモは作成日時の新しい順（更新日時の順だと、自動保存のたびに並びが動くため）',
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
    description:
      'parentId を渡すと、そのメモの中に作る（自分のメモでなければ 404）。一番上の階層に作るときは sectionId でセクションを選ぶ（null なら「メモ」。自分のセクションでなければ 404）。同じ場所の中の一番上に置く',
    auth: true,
    request: { body: CreateArticleBody },
    response: ArticleResponse,
    status: 201,
    responseDescription: '作成したメモ',
    errors: [404],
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
    summary: '自分のメモを並べ替える（同じ親の中で）',
    description:
      'ある親の中（parentId。null なら一番上の階層で、sectionId のセクションの中）の自分のメモの ID を、上から順にすべて送る。送った ID がその場所の自分のメモと一致しない（一部だけ・他人のメモ・別の場所のメモ・一覧が古い）ときは 409 で、何も変えない',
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
 * 移動（別の親の下へ）
 */
route(
  {
    method: 'put',
    path: '/:id/move',
    summary: '自分のメモを、別のメモの中（または、あるセクションの一番上の階層）へ移動する',
    description:
      'parentId のメモの子の、index の位置（0 が一番上）へ動かす。parentId が null なら、sectionId のセクション（null なら「メモ」）の一番上の階層。動かすメモ・移動先が自分のものでなければ 404、自分自身や自分の中のメモの下へは 400',
    auth: true,
    request: { params: ArticleParams, body: MoveArticleBody },
    response: ListArticlesResponse,
    responseDescription: '移動したあとの一覧',
    errors: [404],
  },
  async ({ params, body }, { jwtPayload }) => ({ items: await articleService.move(jwtPayload, params.id, body) })
);

/**
 * 削除
 */
route(
  {
    method: 'delete',
    path: '/:id',
    summary: '自分のメモを削除する',
    description: '中のメモ（子・孫…）も一緒に削除する',
    auth: true,
    request: { params: ArticleParams },
    response: ArticleResponse,
    responseDescription: '削除したメモ',
    errors: [404],
  },
  async ({ params }, { jwtPayload }) => articleService.delete(jwtPayload, params.id)
);

export default router;
