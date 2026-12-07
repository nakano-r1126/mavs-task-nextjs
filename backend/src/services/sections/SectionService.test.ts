import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictException, NotFoundException, UnauthorizedException } from '../../error.exceptions.js';
import SectionService from './SectionService.js';

// 他人のセクションを読み書き・削除できないこと（セキュリティのルール）を確かめる
// セクションを消すと中のメモも消えるので、他人のセクションを消せると、他人のメモまで消せてしまう。そのため ArticleService と同じく例外として書く
// DB は使わず、Prisma をモックにして「条件に authorId（トークンのユーザー）を入れているか」「自分のものでなければ更新・削除を呼ばないか」を見る
const section = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  aggregate: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));
const $transaction = vi.hoisted(() => vi.fn());
vi.mock('../../db/prisma.js', () => ({ default: { section, $transaction } }));

const service = new SectionService();
// ログイン中のユーザーは sample（ID 1）。id 9 は other のセクションという想定
const sample = { userId: 1 };
const row = {
  id: 2,
  name: '仕事',
  position: 0,
  authorId: 1,
  createdAt: new Date('2026-12-07T10:00:00.000Z'),
  updatedAt: new Date('2026-12-07T11:00:00.000Z'),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('一覧（list）', () => {
  it('トークンのユーザーのセクションだけを、並び順（同じなら作った順）に取る。authorId と並び順は返さない', async () => {
    section.findMany.mockResolvedValue([row]);

    expect(await service.list(sample)).toEqual([
      { id: 2, name: '仕事', createdAt: '2026-12-07T10:00:00.000Z', updatedAt: '2026-12-07T11:00:00.000Z' },
    ]);
    expect(section.findMany).toHaveBeenCalledWith({
      where: { authorId: 1 },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  });
});

describe('作成（create）', () => {
  it('作者はトークンのユーザーにし、一番下（並び順の一番大きい値より 1 大きい）に置く', async () => {
    section.aggregate.mockResolvedValue({ _max: { position: 3 } });
    section.create.mockResolvedValue(row);

    await service.create(sample, { name: '仕事' });

    expect(section.aggregate).toHaveBeenCalledWith({ where: { authorId: 1 }, _max: { position: true } });
    expect(section.create).toHaveBeenCalledWith({ data: { name: '仕事', position: 4, authorId: 1 } });
  });

  it('セクションがまだなければ、並び順は 0', async () => {
    section.aggregate.mockResolvedValue({ _max: { position: null } });
    section.create.mockResolvedValue(row);

    await service.create(sample, { name: '仕事' });

    expect(section.create).toHaveBeenCalledWith({ data: { name: '仕事', position: 0, authorId: 1 } });
  });
});

describe('名前の変更（update）', () => {
  it('自分のセクションであることを確かめてから、名前を変える', async () => {
    section.findFirst.mockResolvedValue(row);
    section.update.mockResolvedValue({ ...row, name: '趣味' });

    expect((await service.update(sample, 2, { name: '趣味' })).name).toBe('趣味');
    expect(section.findFirst).toHaveBeenCalledWith({ where: { id: 2, authorId: 1 } });
    expect(section.update).toHaveBeenCalledWith({ where: { id: 2 }, data: { name: '趣味' } });
  });

  it('他人のセクションなら 404 で、update を呼ばない', async () => {
    section.findFirst.mockResolvedValue(null);

    await expect(service.update(sample, 9, { name: '趣味' })).rejects.toThrow(NotFoundException);
    expect(section.findFirst).toHaveBeenCalledWith({ where: { id: 9, authorId: 1 } });
    expect(section.update).not.toHaveBeenCalled();
  });
});

describe('並べ替え（reorder）', () => {
  const updatedAt = new Date('2026-12-07T11:00:00.000Z');
  const owned = [
    { id: 1, position: 0, updatedAt },
    { id: 2, position: 1, updatedAt },
  ];

  it('トークンのユーザーのセクションだけを見て、並び順が変わるものだけを書き換える（更新日時は変えない）', async () => {
    section.findMany.mockResolvedValueOnce(owned).mockResolvedValueOnce([]);
    section.update.mockImplementation((args) => args);

    await service.reorder(sample, { ids: [2, 1] });

    expect(section.findMany).toHaveBeenNthCalledWith(1, {
      where: { authorId: 1 },
      select: { id: true, position: true, updatedAt: true },
    });
    expect(section.update.mock.calls).toEqual([
      [{ where: { id: 2 }, data: { position: 0, updatedAt } }],
      [{ where: { id: 1 }, data: { position: 1, updatedAt } }],
    ]);
    expect($transaction).toHaveBeenCalledTimes(1);
  });

  it.each([
    { label: '他人のセクション（id 9）が混ざっている', ids: [2, 9] },
    { label: '一部だけ', ids: [2] },
  ])('$label なら 409 で、何も書き換えない', async ({ ids }) => {
    section.findMany.mockResolvedValueOnce(owned);

    await expect(service.reorder(sample, { ids })).rejects.toThrow(ConflictException);
    expect(section.update).not.toHaveBeenCalled();
    expect($transaction).not.toHaveBeenCalled();
  });
});

describe('削除（delete）', () => {
  it('自分のセクションであることを確かめてから消し、消したセクションを返す', async () => {
    section.findFirst.mockResolvedValue(row);
    section.delete.mockResolvedValue(row);

    expect((await service.delete(sample, 2)).id).toBe(2);
    expect(section.findFirst).toHaveBeenCalledWith({ where: { id: 2, authorId: 1 } });
    expect(section.delete).toHaveBeenCalledWith({ where: { id: 2 } });
  });

  it('他人のセクションなら 404 で、delete を呼ばない（他人のメモも消えない）', async () => {
    section.findFirst.mockResolvedValue(null);

    await expect(service.delete(sample, 9)).rejects.toThrow(NotFoundException);
    expect(section.delete).not.toHaveBeenCalled();
  });
});

describe('トークンの中身がない', () => {
  it.each([
    { label: '一覧', call: () => service.list(undefined) },
    { label: '作成', call: () => service.create(undefined, { name: '仕事' }) },
    { label: '名前の変更', call: () => service.update(undefined, 2, { name: '仕事' }) },
    { label: '並べ替え', call: () => service.reorder(undefined, { ids: [2] }) },
    { label: '削除', call: () => service.delete(undefined, 2) },
  ])('「$label」は 401 で、DB に触らない', async ({ call }) => {
    await expect(call()).rejects.toThrow(UnauthorizedException);
    for (const fn of Object.values(section)) expect(fn).not.toHaveBeenCalled();
    expect($transaction).not.toHaveBeenCalled();
  });
});
