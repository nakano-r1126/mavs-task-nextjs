import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '../../error.exceptions.js';
import type { ImageStorage } from '../../storage/imageStorage.js';
import ImageService, { detectImageType } from './ImageService.js';

// 他人の画像を見られないこと（セキュリティのルール）と、画像でないものを受け付けないことを確かめる（ArticleService と同じ例外）
// DB は使わず Prisma をモックに、保存先はメモリの Map にする
const image = vi.hoisted(() => ({ create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), deleteMany: vi.fn() }));
const article = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock('../../db/prisma.js', () => ({ default: { image, article } }));

const files = new Map<string, Buffer>();
const storage: ImageStorage = {
  save: vi.fn(async (key: string, data: Buffer) => {
    files.set(key, data);
  }),
  read: vi.fn(async (key: string) => files.get(key)),
  remove: vi.fn(async (key: string) => {
    files.delete(key);
  }),
  list: vi.fn(async () => [...files.keys()]),
};
const service = new ImageService(storage);
// ログイン中のユーザーは sample（ID 1）
const sample = { userId: 1 };

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

beforeEach(() => {
  vi.clearAllMocks();
  files.clear();
});

describe('画像の種類を、中身の先頭のバイトで決める（detectImageType）', () => {
  it.each([
    ['image/png', PNG],
    ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0])],
    ['image/gif', Buffer.from('GIF89a....')],
    ['image/webp', Buffer.from('RIFF\u0000\u0000\u0000\u0000WEBPVP8 ')],
  ])('%s', (type, data) => {
    expect(detectImageType(data)).toBe(type);
  });

  it.each([
    { name: 'SVG（中にスクリプトを書ける）', text: '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>' },
    { name: 'HTML', text: '<!doctype html><script>alert(1)</script>' },
    { name: '途中で切れた PNG', text: '\u0089PNG' },
    { name: 'RIFF だが WebP でない（WAV）', text: 'RIFF\u0000\u0000\u0000\u0000WAVEfmt ' },
  ])('画像でないもの：$name', ({ text }) => {
    expect(detectImageType(Buffer.from(text, 'latin1'))).toBeUndefined();
  });
});

describe('上げる（upload）', () => {
  it('サーバーが作った UUID の名前で中身を置き、DB にトークンのユーザーの画像として情報を入れる', async () => {
    image.create.mockResolvedValue({});

    const result = await service.upload(sample, PNG);

    expect(result).toEqual({ id: expect.stringMatching(UUID), mimeType: 'image/png', size: PNG.length });
    expect(files.get(result.id)).toEqual(PNG);
    expect(image.create).toHaveBeenCalledWith({
      data: { id: result.id, mimeType: 'image/png', size: PNG.length, authorId: 1 },
    });
  });

  it.each([
    { name: '空', data: Buffer.alloc(0) },
    { name: '画像でない（SVG）', data: Buffer.from('<svg onload="alert(1)"></svg>') },
  ])('$name なら 400 で、置かない・DB に入れない', async ({ data }) => {
    await expect(service.upload(sample, data)).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.save).not.toHaveBeenCalled();
    expect(image.create).not.toHaveBeenCalled();
  });

  it('5MB を超えたら 400', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);

    await expect(service.upload(sample, big)).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('DB に入れられなかったら、置いたファイルを消す', async () => {
    image.create.mockRejectedValue(new Error('DB のエラー'));

    await expect(service.upload(sample, PNG)).rejects.toThrow('DB のエラー');
    expect(storage.remove).toHaveBeenCalledTimes(1);
    expect(files.size).toBe(0);
  });
});

describe('見る（read）', () => {
  const id = '3f2c9a1e-7b4d-4e8a-9c21-5d6f0b8e1a47';

  it('トークンのユーザーの画像だけを探し、中身と種類を返す', async () => {
    files.set(id, PNG);
    image.findFirst.mockResolvedValue({ id, mimeType: 'image/png', size: PNG.length, authorId: 1 });

    expect(await service.read(sample, id)).toEqual({ contentType: 'image/png', data: PNG });
    expect(image.findFirst).toHaveBeenCalledWith({ where: { id, authorId: 1 } });
  });

  it('他人の画像・ない画像（条件に合う行がない）なら 404 で、中身を読まない', async () => {
    files.set(id, PNG);
    image.findFirst.mockResolvedValue(null);

    await expect(service.read(sample, id)).rejects.toBeInstanceOf(NotFoundException);
    expect(storage.read).not.toHaveBeenCalled();
  });

  it('DB にあっても、中身のファイルがなければ 404', async () => {
    image.findFirst.mockResolvedValue({ id, mimeType: 'image/png', size: 1, authorId: 1 });

    await expect(service.read(sample, id)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('使われていない画像の掃除（cleanupUnused）', () => {
  const used = '11111111-1111-4111-8111-111111111111';
  const unused = '22222222-2222-4222-8222-222222222222';
  const stray = '33333333-3333-4333-8333-333333333333';
  const now = new Date('2026-12-09T00:00:00.000Z');
  // 本文（JSONB のブロックの配列。ID は大文字でも、入れ子の中のどこに書いてあっても拾う）
  const content = [
    { type: 'paragraph', content: [], children: [{ type: 'memoImage', props: { imageId: used.toUpperCase() } }] },
  ];

  it('どの本文にも出てこない、1 日以上前の画像だけを、DB の行とファイルから消す', async () => {
    files.set(used, PNG);
    files.set(unused, PNG);
    article.findMany.mockResolvedValue([{ content }, { content: '前の形（マークダウン）の本文' }]);
    image.findMany
      .mockResolvedValueOnce([{ id: used }, { id: unused }]) // 1 日以上前の画像
      .mockResolvedValueOnce([{ id: used }]); // ファイルのうち、DB に行があるもの

    expect(await service.cleanupUnused(now)).toEqual({ images: 1, files: 0 });

    // 上げてから 1 日以上たったものだけを候補にする（上げてすぐ・⌘Z で戻すかもしれない画像は消さない）
    expect(image.findMany.mock.calls[0][0]).toEqual({
      where: { createdAt: { lt: new Date('2026-12-08T00:00:00.000Z') } },
      select: { id: true },
    });
    expect(image.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [unused] } } });
    expect([...files.keys()]).toEqual([used]);
  });

  it('消すものがなければ、何も消さない', async () => {
    files.set(used, PNG);
    article.findMany.mockResolvedValue([{ content }]);
    image.findMany.mockResolvedValueOnce([{ id: used }]).mockResolvedValueOnce([{ id: used }]);

    expect(await service.cleanupUnused(now)).toEqual({ images: 0, files: 0 });
    expect(image.deleteMany).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('DB に行がないファイル（ユーザーを消したときに残ったものなど）も消す', async () => {
    files.set(used, PNG);
    files.set(stray, PNG);
    article.findMany.mockResolvedValue([{ content }]);
    image.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: used }]);

    expect(await service.cleanupUnused(now)).toEqual({ images: 0, files: 1 });
    expect([...files.keys()]).toEqual([used]);
  });
});
