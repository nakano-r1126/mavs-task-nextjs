import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import uploadConfig from '../config/upload-config.js';

/**
 * 画像の中身（バイト列）の置き場所
 * 画像の情報（持ち主・種類）は DB、中身はここに置く。置き場所を差し替えられるように、使う側はこの形だけを知る
 * （ローカルではフォルダ。本番なら、同じ形で S3 などのバケットに読み書きするものに替える）
 */
export type ImageStorage = {
  save: (key: string, data: Buffer) => Promise<void>;
  // ないときは undefined
  read: (key: string) => Promise<Buffer | undefined>;
  remove: (key: string) => Promise<void>;
  // 置いてある画像のキーの一覧（掃除で、DB に行がないファイルを探すため）
  list: () => Promise<string[]>;
};

// キーは、サーバーが作った UUID だけ。ほかの形（../ など）は、フォルダの外を指せないよう、読み書きの前に断る
const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const isNotFound = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';

/**
 * フォルダに置く（ローカル開発用。Docker ではボリュームのフォルダ）
 */
export const createLocalImageStorage = (dir = uploadConfig.dir): ImageStorage => {
  const pathOf = (key: string) => {
    if (!KEY.test(key)) throw new Error(`画像のキーの形が正しくありません: ${key}`);
    return path.join(dir, key);
  };

  return {
    save: async (key, data) => {
      const file = pathOf(key);
      await mkdir(dir, { recursive: true });
      // flag 'wx'：同じ名前のファイルがあれば失敗する（上書きしない）
      await writeFile(file, data, { flag: 'wx' });
    },
    read: async (key) => {
      try {
        return await readFile(pathOf(key));
      } catch (error) {
        if (isNotFound(error)) return undefined;
        throw error;
      }
    },
    remove: async (key) => {
      await rm(pathOf(key), { force: true });
    },
    // UUID の名前のファイルだけを返す（.DS_Store など、ほかのファイルには触らない）。フォルダがまだなければ空
    list: async () => {
      try {
        return (await readdir(dir)).filter((name) => KEY.test(name));
      } catch (error) {
        if (isNotFound(error)) return [];
        throw error;
      }
    },
  };
};
