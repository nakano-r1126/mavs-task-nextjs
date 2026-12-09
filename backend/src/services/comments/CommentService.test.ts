import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundException, UnauthorizedException } from '../../error.exceptions.js';
import CommentService from './CommentService.js';

// 他人のメモのコメントを読み書きできないこと・他人のコメントを書き直し・削除できないこと（セキュリティのルール）を確かめる
// ArticleService と同じく例外として、Prisma をモックにして「条件に authorId（トークンのユーザー）を入れているか」「自分のものでなければ更新・削除を呼ばないか」を見る
const article = vi.hoisted(() => ({ findFirst: vi.fn() }));
const comment = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));
vi.mock('../../db/prisma.js', () => ({ default: { article, comment } }));

const service = new CommentService();
// ログイン中のユーザーは sample（ID 1）。メモ 3 は sample のメモ、メモ 9 は other のメモという想定
const sample = { userId: 1 };
const threadId = '6f9b7c1e-2a3d-4e5f-8a9b-0c1d2e3f4a5b';
const row = {
  id: 5,
  articleId: 3,
  authorId: 1,
  threadId: null,
  body: '全体的に順調',
  createdAt: new Date('2026-12-09T10:00:00.000Z'),
  updatedAt: new Date('2026-12-09T11:00:00.000Z'),
  author: { id: 1, name: 'sample' },
};
const withAuthor = { author: { select: { id: true, name: true } } };

beforeEach(() => {
  vi.clearAllMocks();
  article.findFirst.mockResolvedValue({ id: 3 });
});

describe('コメントできるメモか（持ち主だけ）', () => {
  it('メモは、トークンのユーザーのものに絞って探す', async () => {
    comment.findMany.mockResolvedValue([]);

    await service.list(sample, 3);

    expect(article.findFirst).toHaveBeenCalledWith({ where: { id: 3, authorId: 1 }, select: { id: true } });
  });

  it.each([
    { label: '一覧', call: () => service.list(sample, 9) },
    { label: '作成', call: () => service.create(sample, 9, { body: 'a', threadId: null }) },
    { label: '書き直し', call: () => service.update(sample, 9, 5, { body: 'a' }) },
    { label: '削除', call: () => service.delete(sample, 9, 5) },
  ])('「$label」：他人のメモ・ないメモなら 404 で、コメントを読み書きしない', async ({ call }) => {
    article.findFirst.mockResolvedValue(null);

    await expect(call()).rejects.toThrow(NotFoundException);
    expect(comment.findMany).not.toHaveBeenCalled();
    expect(comment.create).not.toHaveBeenCalled();
    expect(comment.update).not.toHaveBeenCalled();
    expect(comment.delete).not.toHaveBeenCalled();
  });

  it('トークンがなければ 401（DB を見ない）', async () => {
    await expect(service.list(undefined, 3)).rejects.toThrow(UnauthorizedException);
    expect(article.findFirst).not.toHaveBeenCalled();
  });
});

describe('一覧（list）', () => {
  it('メモのコメントを書いた順に、書いた人のユーザー名と一緒に返す（authorId は author にまとめる）', async () => {
    comment.findMany.mockResolvedValue([row, { ...row, id: 6, threadId, body: '会議の日を確認' }]);

    expect(await service.list(sample, 3)).toEqual([
      {
        id: 5,
        articleId: 3,
        threadId: null,
        body: '全体的に順調',
        author: { id: 1, name: 'sample' },
        createdAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-09T11:00:00.000Z',
      },
      expect.objectContaining({ id: 6, threadId, body: '会議の日を確認' }),
    ]);
    expect(comment.findMany).toHaveBeenCalledWith({
      where: { articleId: 3 },
      include: withAuthor,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  });
});

describe('作成（create）', () => {
  it.each([
    { label: 'メモ全体', input: { body: '全体的に順調', threadId: null } },
    { label: '選択箇所', input: { body: '会議の日を確認', threadId } },
  ])('「$label」へのコメント：書いた人はトークンのユーザーにし、threadId はそのまま保存する', async ({ input }) => {
    comment.create.mockResolvedValue({ ...row, ...input });

    await service.create(sample, 3, input);

    expect(comment.create).toHaveBeenCalledWith({
      data: { articleId: 3, authorId: 1, threadId: input.threadId, body: input.body },
      include: withAuthor,
    });
  });
});

describe('書き直し・削除（自分のコメントだけ）', () => {
  it('コメントは、そのメモの、トークンのユーザーが書いたものに絞って探す', async () => {
    comment.findFirst.mockResolvedValue(row);
    comment.update.mockResolvedValue({ ...row, body: '書き直した' });

    await service.update(sample, 3, 5, { body: '書き直した' });

    expect(comment.findFirst).toHaveBeenCalledWith({
      where: { id: 5, articleId: 3, authorId: 1 },
      include: withAuthor,
    });
    expect(comment.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { body: '書き直した' }, include: withAuthor });
  });

  it.each([
    { label: '書き直し', call: () => service.update(sample, 3, 5, { body: 'a' }) },
    { label: '削除', call: () => service.delete(sample, 3, 5) },
  ])('「$label」：自分のコメントでない（ほかの人のもの・ほかのメモのもの・ない）なら 404 で、変えない', async ({ call }) => {
    comment.findFirst.mockResolvedValue(null);

    await expect(call()).rejects.toThrow(NotFoundException);
    expect(comment.update).not.toHaveBeenCalled();
    expect(comment.delete).not.toHaveBeenCalled();
  });

  it('削除すると、消したコメントを返す', async () => {
    comment.findFirst.mockResolvedValue(row);

    expect(await service.delete(sample, 3, 5)).toEqual(expect.objectContaining({ id: 5, body: '全体的に順調' }));
    expect(comment.delete).toHaveBeenCalledWith({ where: { id: 5 } });
  });
});
