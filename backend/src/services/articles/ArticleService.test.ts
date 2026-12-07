import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictException, NotFoundException, UnauthorizedException } from '../../error.exceptions.js';
import ArticleService from './ArticleService.js';

// 他人のメモを読み書き・削除できないこと（セキュリティのルール）を確かめる
// サービスのテストは基本書かないが、ここだけは例外。DB は使わず、Prisma をモックにして
// 「条件に authorId（トークンのユーザー）を入れているか」「自分のメモでなければ更新・削除を呼ばないか」を見る
// 本物の DB を含めた動きは E2E で確かめる
const article = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  aggregate: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));
// 並べ替えは、書き換えをまとめて $transaction に渡す
const $transaction = vi.hoisted(() => vi.fn());
vi.mock('../../db/prisma.js', () => ({ default: { article, $transaction } }));

const service = new ArticleService();
// ログイン中のユーザーは sample（ID 1）。id 9 は other のメモという想定
const sample = { userId: 1 };
const row = {
  id: 5,
  title: '買い物リスト',
  content: '牛乳',
  authorId: 1,
  createdAt: new Date('2026-12-05T10:00:00.000Z'),
  updatedAt: new Date('2026-12-05T11:00:00.000Z'),
};
const input = { title: '更新後', content: '卵' };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('一覧（list）', () => {
  it('トークンのユーザーのメモだけを、並び順（同じなら作成日時の新しい順）に取る', async () => {
    article.findMany.mockResolvedValue([row]);

    await service.list(sample);

    expect(article.findMany).toHaveBeenCalledWith({
      where: { authorId: 1 },
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
    });
  });

  it('authorId は返さず、日時は ISO 形式の文字列にする', async () => {
    article.findMany.mockResolvedValue([row]);

    expect(await service.list(sample)).toEqual([
      {
        id: 5,
        title: '買い物リスト',
        content: '牛乳',
        createdAt: '2026-12-05T10:00:00.000Z',
        updatedAt: '2026-12-05T11:00:00.000Z',
      },
    ]);
  });
});

describe('1 件取得（get）', () => {
  it('id とトークンのユーザーの両方で探す', async () => {
    article.findFirst.mockResolvedValue(row);

    await service.get(sample, 5);

    expect(article.findFirst).toHaveBeenCalledWith({ where: { id: 5, authorId: 1 } });
  });

  it('見つからない（他人のメモ・存在しないメモ）なら 404', async () => {
    article.findFirst.mockResolvedValue(null);

    await expect(service.get(sample, 9)).rejects.toThrow(NotFoundException);
  });
});

describe('作成（create）', () => {
  it('作者はトークンのユーザーにし、自分のメモの一番上（並び順の一番小さい値より 1 小さい）に置く', async () => {
    article.aggregate.mockResolvedValue({ _min: { position: -2 } });
    article.create.mockResolvedValue(row);

    await service.create(sample, { title: '買い物リスト', content: '牛乳' });

    expect(article.aggregate).toHaveBeenCalledWith({ where: { authorId: 1 }, _min: { position: true } });
    expect(article.create).toHaveBeenCalledWith({
      data: { title: '買い物リスト', content: '牛乳', position: -3, authorId: 1 },
    });
  });

  it('メモがまだなければ、並び順は 0', async () => {
    article.aggregate.mockResolvedValue({ _min: { position: null } });
    article.create.mockResolvedValue(row);

    await service.create(sample, { title: '', content: '' });

    expect(article.create).toHaveBeenCalledWith({ data: { title: '', content: '', position: 0, authorId: 1 } });
  });
});

describe('更新（update）', () => {
  it('自分のメモであることを確かめてから、タイトルと本文を置き換える', async () => {
    article.findFirst.mockResolvedValue(row);
    article.update.mockResolvedValue({ ...row, ...input });

    expect((await service.update(sample, 5, input)).title).toBe('更新後');
    expect(article.findFirst).toHaveBeenCalledWith({ where: { id: 5, authorId: 1 } });
    expect(article.update).toHaveBeenCalledWith({ where: { id: 5 }, data: input });
  });

  it('他人のメモなら 404 で、update を呼ばない（書き換わらない）', async () => {
    article.findFirst.mockResolvedValue(null);

    await expect(service.update(sample, 9, input)).rejects.toThrow(NotFoundException);
    expect(article.findFirst).toHaveBeenCalledWith({ where: { id: 9, authorId: 1 } });
    expect(article.update).not.toHaveBeenCalled();
  });
});

describe('並べ替え（reorder）', () => {
  // sample のメモは 3 件（id 1・2・3）。今は 1, 2, 3 の順
  const updatedAt = new Date('2026-12-05T11:00:00.000Z');
  const owned = [
    { id: 1, position: 0, updatedAt },
    { id: 2, position: 1, updatedAt },
    { id: 3, position: 2, updatedAt },
  ];

  it('トークンのユーザーのメモだけを見て、並び順が変わるメモだけを書き換える（更新日時は変えない）', async () => {
    article.findMany.mockResolvedValueOnce(owned).mockResolvedValueOnce([]);
    article.update.mockImplementation((args) => args);

    await service.reorder(sample, { ids: [3, 1, 2] });

    expect(article.findMany).toHaveBeenNthCalledWith(1, {
      where: { authorId: 1 },
      select: { id: true, position: true, updatedAt: true },
    });
    expect(article.update.mock.calls).toEqual([
      [{ where: { id: 3 }, data: { position: 0, updatedAt } }],
      [{ where: { id: 1 }, data: { position: 1, updatedAt } }],
      [{ where: { id: 2 }, data: { position: 2, updatedAt } }],
    ]);
    // 書き換えはまとめて 1 つのトランザクションで行う
    expect($transaction).toHaveBeenCalledTimes(1);
  });

  it('並び順が変わらないメモは書き換えない', async () => {
    article.findMany.mockResolvedValueOnce(owned).mockResolvedValueOnce([]);
    article.update.mockImplementation((args) => args);

    await service.reorder(sample, { ids: [1, 3, 2] });

    expect(article.update.mock.calls.map(([args]) => args.where.id)).toEqual([3, 2]);
  });

  it.each([
    { label: '他人のメモ（id 9）が混ざっている', ids: [3, 1, 9] },
    { label: '一部だけ', ids: [3, 1] },
    { label: '自分のメモより多い（別のタブで消したメモが残っている）', ids: [3, 1, 2, 4] },
  ])('$label なら 409 で、何も書き換えない', async ({ ids }) => {
    article.findMany.mockResolvedValueOnce(owned);

    await expect(service.reorder(sample, { ids })).rejects.toThrow(ConflictException);
    expect(article.update).not.toHaveBeenCalled();
    expect($transaction).not.toHaveBeenCalled();
  });
});

describe('削除（delete）', () => {
  it('自分のメモであることを確かめてから消し、消したメモを返す', async () => {
    article.findFirst.mockResolvedValue(row);
    article.delete.mockResolvedValue(row);

    expect((await service.delete(sample, 5)).id).toBe(5);
    expect(article.findFirst).toHaveBeenCalledWith({ where: { id: 5, authorId: 1 } });
    expect(article.delete).toHaveBeenCalledWith({ where: { id: 5 } });
  });

  it('他人のメモなら 404 で、delete を呼ばない（消えない）', async () => {
    article.findFirst.mockResolvedValue(null);

    await expect(service.delete(sample, 9)).rejects.toThrow(NotFoundException);
    expect(article.findFirst).toHaveBeenCalledWith({ where: { id: 9, authorId: 1 } });
    expect(article.delete).not.toHaveBeenCalled();
  });
});

describe('トークンの中身がない', () => {
  it.each([
    { label: '一覧', call: () => service.list(undefined) },
    { label: '1 件取得', call: () => service.get(undefined, 5) },
    { label: '作成', call: () => service.create(undefined, input) },
    { label: '更新', call: () => service.update(undefined, 5, input) },
    { label: '削除', call: () => service.delete(undefined, 5) },
    { label: '並べ替え', call: () => service.reorder(undefined, { ids: [5] }) },
  ])('「$label」は 401 で、DB に触らない', async ({ call }) => {
    await expect(call()).rejects.toThrow(UnauthorizedException);
    for (const fn of Object.values(article)) expect(fn).not.toHaveBeenCalled();
    expect($transaction).not.toHaveBeenCalled();
  });
});
