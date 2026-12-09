import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { BadRequestException, ConflictException, NotFoundException } from '../../error.exceptions.js';
import { tokenCookieOf } from '../../test/auth.js';

// DB を使う ArticleService はモックにする
// 他人のメモを author_id で絞り込めているかは、ArticleService.test.ts（Prisma をモック）と E2E（本物の DB）で確かめる
const articleService = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  reorder: vi.fn(),
  move: vi.fn(),
}));
vi.mock('../../services/articles/ArticleService.js', () => ({
  default: class {
    list = articleService.list;
    get = articleService.get;
    create = articleService.create;
    update = articleService.update;
    delete = articleService.delete;
    reorder = articleService.reorder;
    move = articleService.move;
  },
}));

const app = createApp();
const cookie = tokenCookieOf(1);
// 本文のブロックの例。色や入れ子（children）など、type 以外の項目も持つ
const milk = [
  {
    type: 'checkListItem',
    id: 'b1',
    props: { checked: false, textColor: 'red' },
    content: [{ type: 'text', text: '牛乳', styles: { bold: true } }],
    children: [{ type: 'paragraph', props: {}, content: [], children: [] }],
  },
];
const memo = {
  id: 5,
  title: '買い物リスト',
  content: milk,
  parentId: null,
  sectionId: null,
  createdAt: '2026-12-05T10:00:00.000Z',
  updatedAt: '2026-12-05T10:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  // vi.spyOn で差し替えたもの（console.error）を元に戻す
  vi.restoreAllMocks();
});

describe('認証', () => {
  const routes: { method: 'get' | 'post' | 'put' | 'delete'; path: string }[] = [
    { method: 'get', path: '/articles' },
    { method: 'get', path: '/articles/5' },
    { method: 'post', path: '/articles' },
    { method: 'put', path: '/articles/5' },
    { method: 'put', path: '/articles/order' },
    { method: 'put', path: '/articles/5/move' },
    { method: 'delete', path: '/articles/5' },
  ];

  it.each(routes)('Cookie がなければ $method $path は 401 で、サービスを呼ばない', async ({ method, path }) => {
    const response = await request(app)[method](path).send({ title: 'a', content: [] });
    expect(response.status).toBe(401);
    for (const fn of Object.values(articleService)) expect(fn).not.toHaveBeenCalled();
  });
});

describe('GET /articles', () => {
  it('トークンのユーザーで一覧を取り、{ items: [...] } で返す', async () => {
    articleService.list.mockResolvedValue([memo]);

    const response = await request(app).get('/articles').set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [memo] });
    expect(articleService.list).toHaveBeenCalledWith({ userId: 1 });
  });

  it('authorId など、スキーマにない項目は返さない', async () => {
    articleService.list.mockResolvedValue([{ ...memo, authorId: 1 }]);

    const response = await request(app).get('/articles').set('Cookie', cookie);

    expect(response.body.items[0]).not.toHaveProperty('authorId');
  });
});

describe('GET /articles/:id', () => {
  it('URL の id を数値にしてサービスに渡す', async () => {
    articleService.get.mockResolvedValue(memo);

    const response = await request(app).get('/articles/5').set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(articleService.get).toHaveBeenCalledWith({ userId: 1 }, 5);
  });

  it('id が数値でなければ 400 で、サービスを呼ばない', async () => {
    const response = await request(app).get('/articles/abc').set('Cookie', cookie);

    expect(response.status).toBe(400);
    expect(response.body.issues[0].path).toBe('params.id');
    expect(articleService.get).not.toHaveBeenCalled();
  });

  it('サービスが「見つからない」を投げたら 404（他人のメモも同じ）', async () => {
    articleService.get.mockRejectedValue(new NotFoundException('メモが見つかりません'));

    const response = await request(app).get('/articles/5').set('Cookie', cookie);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'メモが見つかりません' });
  });

  it('想定外のエラーは 500 で、中身は返さない', async () => {
    articleService.get.mockRejectedValue(new Error('DB の接続が切れた'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).get('/articles/5').set('Cookie', cookie);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'サーバーでエラーが発生しました' });
  });
});

describe('POST /articles', () => {
  it('作成すると 201 で、タイトルの前後の空白を除いてサービスに渡す', async () => {
    articleService.create.mockResolvedValue(memo);

    const response = await request(app)
      .post('/articles')
      .set('Cookie', cookie)
      .send({ title: '  買い物リスト  ', content: milk });

    expect(response.status).toBe(201);
    expect(response.body).toEqual(memo);
    expect(articleService.create).toHaveBeenCalledWith(
      { userId: 1 },
      { title: '買い物リスト', content: milk, parentId: null, sectionId: null }
    );
  });

  it('authorId を送っても受け取らない（作者はトークンのユーザー）', async () => {
    articleService.create.mockResolvedValue(memo);

    await request(app).post('/articles').set('Cookie', cookie).send({ title: 'a', content: [], authorId: 2 });

    expect(articleService.create).toHaveBeenCalledWith(
      { userId: 1 },
      { title: 'a', content: [], parentId: null, sectionId: null }
    );
  });

  it('タイトルが空でも作れる（「新しいメモ」を押した瞬間に作るため）', async () => {
    articleService.create.mockResolvedValue({ ...memo, title: '' });

    const response = await request(app).post('/articles').set('Cookie', cookie).send({ title: '', content: [] });

    expect(response.status).toBe(201);
    expect(articleService.create).toHaveBeenCalledWith(
      { userId: 1 },
      { title: '', content: [], parentId: null, sectionId: null }
    );
  });

  it('親のメモを指定すると、その ID をサービスに渡す。親が見つからない（他人のメモ）なら 404', async () => {
    articleService.create.mockRejectedValue(new NotFoundException('親のメモが見つかりません'));

    const response = await request(app)
      .post('/articles')
      .set('Cookie', cookie)
      .send({ title: '', content: [], parentId: 9, sectionId: null });

    expect(articleService.create).toHaveBeenCalledWith(
      { userId: 1 },
      { title: '', content: [], parentId: 9, sectionId: null }
    );
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: '親のメモが見つかりません' });
  });

  it('タイトルが 255 文字を超えたら 400 と issues を返し、サービスを呼ばない', async () => {
    const response = await request(app)
      .post('/articles')
      .set('Cookie', cookie)
      .send({ title: 'あ'.repeat(256), content: [] });

    expect(response.status).toBe(400);
    expect(response.body.issues).toEqual([{ path: 'body.title', message: 'タイトルは 255 文字以内で入力してください' }]);
    expect(articleService.create).not.toHaveBeenCalled();
  });
  it('本文がブロックの配列でない（type のないブロック）なら 400 で、サービスを呼ばない', async () => {
    const response = await request(app)
      .post('/articles')
      .set('Cookie', cookie)
      .send({ title: 'a', content: [{ text: '牛乳' }] });

    expect(response.status).toBe(400);
    expect(response.body.issues[0].path).toMatch(/^body\.content/);
    expect(articleService.create).not.toHaveBeenCalled();
  });
});

describe('PUT /articles/:id', () => {
  it('id と入力をサービスに渡し、更新したメモを返す', async () => {
    articleService.update.mockResolvedValue({ ...memo, title: '更新後' });

    const response = await request(app)
      .put('/articles/5')
      .set('Cookie', cookie)
      .send({ title: '更新後', content: milk });

    expect(response.status).toBe(200);
    expect(response.body.title).toBe('更新後');
    expect(articleService.update).toHaveBeenCalledWith({ userId: 1 }, 5, { title: '更新後', content: milk });
  });

  it('本文のブロックは、type 以外の項目（props・中の文字・入れ子）も落とさずにそのまま返す', async () => {
    articleService.update.mockResolvedValue(memo);

    const response = await request(app).put('/articles/5').set('Cookie', cookie).send({ title: 'a', content: milk });

    expect(response.body.content).toEqual(milk);
  });

  it('前の形（マークダウン）の本文は、文字列のまま受け取って返す', async () => {
    articleService.update.mockResolvedValue({ ...memo, content: '# 買い物' });

    const response = await request(app).put('/articles/5').set('Cookie', cookie).send({ title: 'a', content: '# 買い物' });

    expect(articleService.update).toHaveBeenCalledWith({ userId: 1 }, 5, { title: 'a', content: '# 買い物' });
    expect(response.body.content).toBe('# 買い物');
  });
});

describe('DELETE /articles/:id', () => {
  it('id をサービスに渡し、消したメモを返す', async () => {
    articleService.delete.mockResolvedValue(memo);

    const response = await request(app).delete('/articles/5').set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(memo);
    expect(articleService.delete).toHaveBeenCalledWith({ userId: 1 }, 5);
  });

  it('サービスが「見つからない」を投げたら 404', async () => {
    articleService.delete.mockRejectedValue(new NotFoundException('メモが見つかりません'));

    const response = await request(app).delete('/articles/5').set('Cookie', cookie);

    expect(response.status).toBe(404);
  });
});

describe('PUT /articles/order', () => {
  it('ID の並びをサービスに渡し、並べ替えたあとの一覧を { items: [...] } で返す（/:id の更新と取り違えない）', async () => {
    articleService.reorder.mockResolvedValue([memo]);

    const response = await request(app).put('/articles/order').set('Cookie', cookie).send({ ids: [5] });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [memo] });
    expect(articleService.reorder).toHaveBeenCalledWith({ userId: 1 }, { parentId: null, sectionId: null, ids: [5] });
    expect(articleService.update).not.toHaveBeenCalled();
  });

  it('同じ ID が 2 回入っていたら 400 で、サービスを呼ばない', async () => {
    const response = await request(app).put('/articles/order').set('Cookie', cookie).send({ ids: [5, 5] });

    expect(response.status).toBe(400);
    expect(articleService.reorder).not.toHaveBeenCalled();
  });

  it('サービスが「一覧が最新でない」を投げたら 409（他人のメモが混ざっていても同じ）', async () => {
    articleService.reorder.mockRejectedValue(new ConflictException('メモの一覧が最新ではありません。画面を再読み込みしてください'));

    const response = await request(app).put('/articles/order').set('Cookie', cookie).send({ ids: [5, 9] });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ message: 'メモの一覧が最新ではありません。画面を再読み込みしてください' });
  });
});

describe('PUT /articles/:id/move', () => {
  it('id・親・位置をサービスに渡し、移動したあとの一覧を { items: [...] } で返す', async () => {
    articleService.move.mockResolvedValue([memo]);

    const response = await request(app)
      .put('/articles/5/move')
      .set('Cookie', cookie)
      .send({ parentId: 3, sectionId: 2, index: 1 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [memo] });
    expect(articleService.move).toHaveBeenCalledWith({ userId: 1 }, 5, { parentId: 3, sectionId: 2, index: 1 });
    expect(articleService.update).not.toHaveBeenCalled();
  });

  it('親がなければ 400 で、サービスを呼ばない', async () => {
    const response = await request(app).put('/articles/5/move').set('Cookie', cookie).send({ index: 0 });

    expect(response.status).toBe(400);
    expect(articleService.move).not.toHaveBeenCalled();
  });

  it('サービスが「自分の中へは動かせない」を投げたら 400 で、その理由を返す', async () => {
    articleService.move.mockRejectedValue(
      new BadRequestException('メモを、そのメモ自身やその中のメモの下には移動できません')
    );

    const response = await request(app).put('/articles/5/move').set('Cookie', cookie).send({ parentId: 6 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'メモを、そのメモ自身やその中のメモの下には移動できません', issues: [] });
  });
});
