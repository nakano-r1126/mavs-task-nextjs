import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '../../error.exceptions.js';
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
  parentId: null,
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
        parentId: null,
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
  it('作者はトークンのユーザーにし、同じ親の中の一番上（並び順の一番小さい値より 1 小さい）に置く', async () => {
    article.aggregate.mockResolvedValue({ _min: { position: -2 } });
    article.create.mockResolvedValue(row);

    await service.create(sample, { title: '買い物リスト', content: '牛乳', parentId: null });

    expect(article.aggregate).toHaveBeenCalledWith({
      where: { authorId: 1, parentId: null },
      _min: { position: true },
    });
    expect(article.create).toHaveBeenCalledWith({
      data: { title: '買い物リスト', content: '牛乳', position: -3, parentId: null, authorId: 1 },
    });
  });

  it('同じ親の中にメモがまだなければ、並び順は 0', async () => {
    article.aggregate.mockResolvedValue({ _min: { position: null } });
    article.create.mockResolvedValue(row);

    await service.create(sample, { title: '', content: '', parentId: null });

    expect(article.create).toHaveBeenCalledWith({
      data: { title: '', content: '', position: 0, parentId: null, authorId: 1 },
    });
  });

  it('親を渡したら、親が自分のメモであることを確かめてから、その中に作る', async () => {
    article.findFirst.mockResolvedValue(row);
    article.aggregate.mockResolvedValue({ _min: { position: null } });
    article.create.mockResolvedValue({ ...row, id: 6, parentId: 5 });

    await service.create(sample, { title: '', content: '', parentId: 5 });

    expect(article.findFirst).toHaveBeenCalledWith({ where: { id: 5, authorId: 1 } });
    expect(article.aggregate).toHaveBeenCalledWith({ where: { authorId: 1, parentId: 5 }, _min: { position: true } });
    expect(article.create).toHaveBeenCalledWith({
      data: { title: '', content: '', position: 0, parentId: 5, authorId: 1 },
    });
  });

  it('親が他人のメモなら 404 で、作らない（他人のメモの中に入り込めない）', async () => {
    article.findFirst.mockResolvedValue(null);

    await expect(service.create(sample, { title: '', content: '', parentId: 9 })).rejects.toThrow(NotFoundException);
    expect(article.findFirst).toHaveBeenCalledWith({ where: { id: 9, authorId: 1 } });
    expect(article.create).not.toHaveBeenCalled();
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

  it('トークンのユーザーの、その親の中のメモだけを見て、並び順が変わるメモだけを書き換える（更新日時は変えない）', async () => {
    article.findMany.mockResolvedValueOnce(owned).mockResolvedValueOnce([]);
    article.update.mockImplementation((args) => args);

    await service.reorder(sample, { parentId: null, ids: [3, 1, 2] });

    expect(article.findMany).toHaveBeenNthCalledWith(1, {
      where: { authorId: 1, parentId: null },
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

    await service.reorder(sample, { parentId: null, ids: [1, 3, 2] });

    expect(article.update.mock.calls.map(([args]) => args.where.id)).toEqual([3, 2]);
  });

  it.each([
    { label: '他人のメモ（id 9）が混ざっている', ids: [3, 1, 9] },
    { label: '一部だけ', ids: [3, 1] },
    { label: '自分のメモより多い（別のタブで消したメモ・別の親のメモが残っている）', ids: [3, 1, 2, 4] },
  ])('$label なら 409 で、何も書き換えない', async ({ ids }) => {
    article.findMany.mockResolvedValueOnce(owned);

    await expect(service.reorder(sample, { parentId: null, ids })).rejects.toThrow(ConflictException);
    expect(article.update).not.toHaveBeenCalled();
    expect($transaction).not.toHaveBeenCalled();
  });
});

describe('移動（move）', () => {
  // sample のメモ：1 の中に 2、2 の中に 3。一番上の階層は 1 と 4
  const updatedAt = new Date('2026-12-05T11:00:00.000Z');
  const owned = [
    { id: 1, parentId: null, position: 0, updatedAt },
    { id: 4, parentId: null, position: 1, updatedAt },
    { id: 2, parentId: 1, position: 0, updatedAt },
    { id: 3, parentId: 2, position: 0, updatedAt },
  ];

  it('トークンのユーザーのメモだけを見て、動かした先の位置に差し込み、変わるメモだけを書き換える（更新日時は変えない）', async () => {
    article.findMany.mockResolvedValueOnce(owned).mockResolvedValueOnce([]);
    article.update.mockImplementation((args) => args);

    // 3 を、一番上の階層の 2 番目（1 と 4 の間）へ
    await service.move(sample, 3, { parentId: null, index: 1 });

    expect(article.findMany).toHaveBeenNthCalledWith(1, {
      where: { authorId: 1 },
      select: { id: true, parentId: true, position: true, updatedAt: true },
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
    });
    expect(article.update.mock.calls).toEqual([
      [{ where: { id: 3 }, data: { position: 1, parentId: null, updatedAt } }],
      [{ where: { id: 4 }, data: { position: 2, updatedAt } }],
    ]);
    expect($transaction).toHaveBeenCalledTimes(1);
  });

  it('並び順が同じでも、親が変わるなら書き換える', async () => {
    article.findMany.mockResolvedValueOnce(owned).mockResolvedValueOnce([]);
    article.update.mockImplementation((args) => args);

    // 3（並び順 0）を、4 の中の一番上（並び順 0）へ
    await service.move(sample, 3, { parentId: 4, index: 0 });

    expect(article.update.mock.calls).toEqual([[{ where: { id: 3 }, data: { position: 0, parentId: 4, updatedAt } }]]);
  });

  it('位置が子の数より大きければ、一番下に置く', async () => {
    article.findMany.mockResolvedValueOnce(owned).mockResolvedValueOnce([]);
    article.update.mockImplementation((args) => args);

    await service.move(sample, 2, { parentId: null, index: 99 });

    expect(article.update.mock.calls).toEqual([[{ where: { id: 2 }, data: { position: 2, parentId: null, updatedAt } }]]);
  });

  it.each([
    { label: '動かすメモが他人のメモ（id 9）', id: 9, parentId: null },
    { label: '移動先が他人のメモ（id 9）', id: 3, parentId: 9 },
  ])('$label なら 404 で、何も書き換えない', async ({ id, parentId }) => {
    article.findMany.mockResolvedValueOnce(owned);

    await expect(service.move(sample, id, { parentId, index: 0 })).rejects.toThrow(NotFoundException);
    expect(article.update).not.toHaveBeenCalled();
    expect($transaction).not.toHaveBeenCalled();
  });

  it.each([
    { label: '自分自身の中', parentId: 1 },
    { label: '子（2）の中', parentId: 2 },
    { label: '孫（3）の中', parentId: 3 },
  ])('$label へは動かせない（400）で、何も書き換えない', async ({ parentId }) => {
    article.findMany.mockResolvedValueOnce(owned);

    await expect(service.move(sample, 1, { parentId, index: 0 })).rejects.toThrow(BadRequestException);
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
    { label: '作成', call: () => service.create(undefined, { ...input, parentId: null }) },
    { label: '更新', call: () => service.update(undefined, 5, input) },
    { label: '削除', call: () => service.delete(undefined, 5) },
    { label: '並べ替え', call: () => service.reorder(undefined, { parentId: null, ids: [5] }) },
    { label: '移動', call: () => service.move(undefined, 5, { parentId: null, index: 0 }) },
  ])('「$label」は 401 で、DB に触らない', async ({ call }) => {
    await expect(call()).rejects.toThrow(UnauthorizedException);
    for (const fn of Object.values(article)) expect(fn).not.toHaveBeenCalled();
    expect($transaction).not.toHaveBeenCalled();
  });
});
