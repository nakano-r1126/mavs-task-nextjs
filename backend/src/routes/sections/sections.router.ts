import { createApiRouter } from '../apiRouter.js';
import {
  CreateSectionBody,
  ListSectionsResponse,
  ReorderSectionsBody,
  SectionParams,
  SectionResponse,
  UpdateSectionBody,
} from '../../schemas/section.schema.js';
import SectionService from '../../services/sections/SectionService.js';

const sectionService = new SectionService();

const { router, route } = createApiRouter({
  basePath: '/sections',
  tag: {
    name: 'sections',
    description: 'サイドバーのセクション（ログイン中のユーザーのものだけを扱う）。一番上の「メモ」はここには含まない',
  },
});

/**
 * 一覧
 */
route(
  {
    method: 'get',
    path: '/',
    summary: '自分のセクションの一覧を取得する',
    description: 'サイドバーの並び順で返す。一番上の「メモ」（sectionId が null のメモの置き場所）は含まない',
    auth: true,
    request: {},
    response: ListSectionsResponse,
  },
  async (input, { jwtPayload }) => ({ items: await sectionService.list(jwtPayload) })
);

/**
 * 作成
 */
route(
  {
    method: 'post',
    path: '/',
    summary: 'セクションを作成する',
    description: '一番下に置く',
    auth: true,
    request: { body: CreateSectionBody },
    response: SectionResponse,
    status: 201,
    responseDescription: '作成したセクション',
  },
  async ({ body }, { jwtPayload }) => sectionService.create(jwtPayload, body)
);

/**
 * 並べ替え
 * PUT /sections/:id より先に登録する（後にすると、"order" が :id として扱われて 400 になる）
 */
route(
  {
    method: 'put',
    path: '/order',
    summary: '自分のセクションを並べ替える',
    description:
      '自分のセクションの ID を、上から順にすべて送る。一致しない（一部だけ・他人のもの・一覧が古い）ときは 409 で、何も変えない',
    auth: true,
    request: { body: ReorderSectionsBody },
    response: ListSectionsResponse,
    responseDescription: '並べ替えたあとの一覧',
    errors: [409],
  },
  async ({ body }, { jwtPayload }) => ({ items: await sectionService.reorder(jwtPayload, body) })
);

/**
 * 名前の変更
 */
route(
  {
    method: 'put',
    path: '/:id',
    summary: '自分のセクションの名前を変える',
    auth: true,
    request: { params: SectionParams, body: UpdateSectionBody },
    response: SectionResponse,
    responseDescription: '変更したセクション',
    errors: [404],
  },
  async ({ params, body }, { jwtPayload }) => sectionService.update(jwtPayload, params.id, body)
);

/**
 * 削除
 */
route(
  {
    method: 'delete',
    path: '/:id',
    summary: '自分のセクションを削除する',
    description: '中のメモ（子・孫も）も一緒に削除する',
    auth: true,
    request: { params: SectionParams },
    response: SectionResponse,
    responseDescription: '削除したセクション',
    errors: [404],
  },
  async ({ params }, { jwtPayload }) => sectionService.delete(jwtPayload, params.id)
);

export default router;
