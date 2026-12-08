import path from 'node:path';
import { z } from '../openapi/zod.js';

// 使われていない画像を消すまで待つ時間（秒）。設定がなければ 1 日
// 上げてすぐの画像（まだ保存していない・⌘Z で戻すかもしれない）を消さないため
// 測るのは「上げてから」の時間。古い画像は、本文から消した直後の起動でも消える（「使われなくなってから」で測るのは改善点）
// 動きを確かめるときは backend/.env で IMAGE_CLEANUP_GRACE_SECONDS=60 などにする
const cleanupGrace = z.coerce
  .number()
  .int()
  .min(0)
  .default(24 * 60 * 60)
  .safeParse(process.env.IMAGE_CLEANUP_GRACE_SECONDS || undefined);
if (!cleanupGrace.success) {
  throw new Error('IMAGE_CLEANUP_GRACE_SECONDS は 0 以上の整数（秒）で指定してください');
}

/**
 * 画像の保存先と受け付けるもの
 * - 保存先のフォルダは UPLOAD_DIR（Docker では、ソースのフォルダの外にあるボリューム）。ないときは backend/uploads（git には入れない）
 * - 本番でバケット（S3 など）に置くときは、storage/imageStorage.ts の保存先を差し替える
 */
export default {
  dir: path.resolve(process.env.UPLOAD_DIR || 'uploads'),
  // 1 枚の大きさの上限（5MB）。スクリーンショットなら十分な大きさ
  maxBytes: 5 * 1024 * 1024,
  cleanupGraceSeconds: cleanupGrace.data,
};
