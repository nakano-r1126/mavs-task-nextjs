import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { NotFoundException } from '../../error.exceptions.js';
import { tokenCookieOf } from '../../test/auth.js';

// DB を使う CommentService はモックにする
// 他人のメモ・他人のコメントを author_id で絞り込めているかは、CommentService.test.ts（Prisma をモック）で確かめる
const commentService = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));
vi.mock('../../services/comments/CommentService.js', () => ({
  default: class {
    list = commentService.list;
    create = commentService.create;
    update = commentService.update;
    delete = commentService.delete;
  },
}));

const app = createApp();
const cookie = tokenCookieOf(1);
const comment = {
  id: 5,
  articleId: 3,
  threadId: null,
  body: '全体的に順調',
  author: { id: 1, name: 'sample' },
  createdAt: '2026-12-09T10:00:00.000Z',
  updatedAt: '2026-12-09T10:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('認証', () => {
  const routes: { method: 'get' | 'post' | 'put' | 'delete'; path: string }[] = [
    { method: 'get', path: '/articles/3/comments' },
    { method: 'post', path: '/articles/3/comments' },
    { method: 'put', path: '/articles/3/comments/5' },
    { method: 'delete', path: '/articles/3/comments/5' },
  ];

  it.each(routes)('Cookie がなければ $method $path は 401 で、サービスを呼ばない', async ({ method, path }) => {
    const response = await request(app)[method](path).send({ body: 'a' });

    expect(response.status).toBe(401);
    expect(commentService.list).not.toHaveBeenCalled();
    expect(commentService.create).not.toHaveBeenCalled();
    expect(commentService.update).not.toHaveBeenCalled();
    expect(commentService.delete).not.toHaveBeenCalled();
  });
});

describe('GET /articles/:id/comments', () => {
  it('200 で { items: [...] } を返す。メモの ID は数値にしてサービスに渡す', async () => {
    commentService.list.mockResolvedValue([comment]);

    const response = await request(app).get('/articles/3/comments').set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [comment] });
    expect(commentService.list).toHaveBeenCalledWith({ userId: 1 }, 3);
  });

  it('他人のメモ・ないメモは 404', async () => {
    commentService.list.mockRejectedValue(new NotFoundException('メモが見つかりません'));

    const response = await request(app).get('/articles/9/comments').set('Cookie', cookie);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'メモが見つかりません' });
  });
});

describe('POST /articles/:id/comments', () => {
  it('201 で作成したコメントを返す。threadId を渡さなければ null にしてサービスに渡す', async () => {
    commentService.create.mockResolvedValue(comment);

    const response = await request(app).post('/articles/3/comments').set('Cookie', cookie).send({ body: '全体的に順調' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual(comment);
    expect(commentService.create).toHaveBeenCalledWith({ userId: 1 }, 3, { body: '全体的に順調', threadId: null });
  });

  it('本文が空白だけなら 400 で、サービスを呼ばない（入力の細部は comment.schema.test.ts）', async () => {
    const response = await request(app).post('/articles/3/comments').set('Cookie', cookie).send({ body: '  ' });

    expect(response.status).toBe(400);
    expect(response.body.issues).toEqual([{ path: 'body.body', message: 'コメントを入力してください' }]);
    expect(commentService.create).not.toHaveBeenCalled();
  });
});

describe('PUT /articles/:id/comments/:commentId', () => {
  it('200 で書き直したコメントを返す。メモとコメントの ID を数値にしてサービスに渡す', async () => {
    commentService.update.mockResolvedValue({ ...comment, body: '書き直した' });

    const response = await request(app).put('/articles/3/comments/5').set('Cookie', cookie).send({ body: '書き直した' });

    expect(response.status).toBe(200);
    expect(response.body.body).toBe('書き直した');
    expect(commentService.update).toHaveBeenCalledWith({ userId: 1 }, 3, 5, { body: '書き直した' });
  });
});

describe('DELETE /articles/:id/comments/:commentId', () => {
  it('200 で消したコメントを返す', async () => {
    commentService.delete.mockResolvedValue(comment);

    const response = await request(app).delete('/articles/3/comments/5').set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(comment);
    expect(commentService.delete).toHaveBeenCalledWith({ userId: 1 }, 3, 5);
  });

  it('自分のコメントでなければ 404', async () => {
    commentService.delete.mockRejectedValue(new NotFoundException('コメントが見つかりません'));

    const response = await request(app).delete('/articles/3/comments/99').set('Cookie', cookie);

    expect(response.status).toBe(404);
  });
});
