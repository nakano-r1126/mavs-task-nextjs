import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { ConflictException, NotFoundException } from '../../error.exceptions.js';
import { tokenCookieOf } from '../../test/auth.js';

// DB を使う SectionService はモックにする
// 他人のセクションを author_id で絞り込めているかは、SectionService.test.ts（Prisma をモック）で確かめる
const sectionService = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  reorder: vi.fn(),
  delete: vi.fn(),
}));
vi.mock('../../services/sections/SectionService.js', () => ({
  default: class {
    list = sectionService.list;
    create = sectionService.create;
    update = sectionService.update;
    reorder = sectionService.reorder;
    delete = sectionService.delete;
  },
}));

const app = createApp();
const cookie = tokenCookieOf(1);
const section = {
  id: 2,
  name: '仕事',
  createdAt: '2026-12-07T10:00:00.000Z',
  updatedAt: '2026-12-07T10:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('認証', () => {
  const routes: { method: 'get' | 'post' | 'put' | 'delete'; path: string }[] = [
    { method: 'get', path: '/sections' },
    { method: 'post', path: '/sections' },
    { method: 'put', path: '/sections/2' },
    { method: 'put', path: '/sections/order' },
    { method: 'delete', path: '/sections/2' },
  ];

  it.each(routes)('Cookie がなければ $method $path は 401 で、サービスを呼ばない', async ({ method, path }) => {
    const response = await request(app)[method](path).send({ name: '仕事', ids: [] });
    expect(response.status).toBe(401);
    for (const fn of Object.values(sectionService)) expect(fn).not.toHaveBeenCalled();
  });
});

describe('GET /sections', () => {
  it('トークンのユーザーで一覧を取り、{ items: [...] } で返す。スキーマにない項目は返さない', async () => {
    sectionService.list.mockResolvedValue([{ ...section, authorId: 1, position: 0 }]);

    const response = await request(app).get('/sections').set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [section] });
    expect(sectionService.list).toHaveBeenCalledWith({ userId: 1 });
  });
});

describe('POST /sections', () => {
  it('作成すると 201 で、名前の前後の空白を除いてサービスに渡す', async () => {
    sectionService.create.mockResolvedValue(section);

    const response = await request(app).post('/sections').set('Cookie', cookie).send({ name: '  仕事  ', authorId: 2 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual(section);
    expect(sectionService.create).toHaveBeenCalledWith({ userId: 1 }, { name: '仕事' });
  });

  it('名前が空なら 400 と issues を返し、サービスを呼ばない（バリデーションの代表。細部はスキーマの単体テスト）', async () => {
    const response = await request(app).post('/sections').set('Cookie', cookie).send({ name: '' });

    expect(response.status).toBe(400);
    expect(response.body.issues[0].message).toBe('セクションの名前を入力してください');
    expect(sectionService.create).not.toHaveBeenCalled();
  });
});

describe('PUT /sections/:id', () => {
  it('id と名前をサービスに渡し、変更したセクションを返す', async () => {
    sectionService.update.mockResolvedValue({ ...section, name: '趣味' });

    const response = await request(app).put('/sections/2').set('Cookie', cookie).send({ name: '趣味' });

    expect(response.status).toBe(200);
    expect(response.body.name).toBe('趣味');
    expect(sectionService.update).toHaveBeenCalledWith({ userId: 1 }, 2, { name: '趣味' });
  });

  it('サービスが「見つからない」を投げたら 404（他人のセクションも同じ）', async () => {
    sectionService.update.mockRejectedValue(new NotFoundException('セクションが見つかりません'));

    const response = await request(app).put('/sections/9').set('Cookie', cookie).send({ name: '趣味' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'セクションが見つかりません' });
  });
});

describe('PUT /sections/order', () => {
  it('ID の並びをサービスに渡し、並べ替えたあとの一覧を返す（/:id の名前の変更と取り違えない）', async () => {
    sectionService.reorder.mockResolvedValue([section]);

    const response = await request(app).put('/sections/order').set('Cookie', cookie).send({ ids: [2] });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [section] });
    expect(sectionService.reorder).toHaveBeenCalledWith({ userId: 1 }, { ids: [2] });
    expect(sectionService.update).not.toHaveBeenCalled();
  });

  it('サービスが「一覧が最新でない」を投げたら 409', async () => {
    sectionService.reorder.mockRejectedValue(new ConflictException('セクションの一覧が最新ではありません'));

    const response = await request(app).put('/sections/order').set('Cookie', cookie).send({ ids: [2, 9] });

    expect(response.status).toBe(409);
  });
});

describe('DELETE /sections/:id', () => {
  it('id をサービスに渡し、消したセクションを返す', async () => {
    sectionService.delete.mockResolvedValue(section);

    const response = await request(app).delete('/sections/2').set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(section);
    expect(sectionService.delete).toHaveBeenCalledWith({ userId: 1 }, 2);
  });

  it('サービスが「見つからない」を投げたら 404', async () => {
    sectionService.delete.mockRejectedValue(new NotFoundException('セクションが見つかりません'));

    const response = await request(app).delete('/sections/9').set('Cookie', cookie);

    expect(response.status).toBe(404);
  });
});
