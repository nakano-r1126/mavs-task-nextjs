import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLocalImageStorage } from './imageStorage.js';

// フォルダに置く保存先。フォルダの外を指すキーを断ることを、一時フォルダで確かめる
let dir: string;
const key = '3f2c9a1e-7b4d-4e8a-9c21-5d6f0b8e1a47';

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'images-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('フォルダに置く保存先', () => {
  it('置いて、読んで、消せる。ないものは undefined', async () => {
    const storage = createLocalImageStorage(dir);

    await storage.save(key, Buffer.from('abc'));
    expect(await storage.read(key)).toEqual(Buffer.from('abc'));
    await storage.remove(key);
    expect(await storage.read(key)).toBeUndefined();
  });

  it('一覧は UUID の名前のファイルだけ（ほかのファイルには触らない）。フォルダがまだなければ空', async () => {
    expect(await createLocalImageStorage(path.join(dir, 'まだない')).list()).toEqual([]);

    const storage = createLocalImageStorage(dir);
    await storage.save(key, Buffer.from('abc'));
    await writeFile(path.join(dir, '.DS_Store'), '');

    expect(await storage.list()).toEqual([key]);
  });

  it('同じキーには上書きしない', async () => {
    const storage = createLocalImageStorage(dir);
    await storage.save(key, Buffer.from('abc'));

    await expect(storage.save(key, Buffer.from('xyz'))).rejects.toThrow();
    expect(await storage.read(key)).toEqual(Buffer.from('abc'));
  });

  it.each(['../evil', '../../etc/passwd', 'a/b', 'not-a-uuid', `${key}/../x`])(
    'UUID でないキー（%s）は、読み書きの前に断る',
    async (badKey) => {
      const storage = createLocalImageStorage(dir);

      await expect(storage.save(badKey, Buffer.from('x'))).rejects.toThrow('キーの形');
      await expect(storage.read(badKey)).rejects.toThrow('キーの形');
      expect(await readdir(dir)).toEqual([]);
    }
  );
});
