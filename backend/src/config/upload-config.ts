import path from 'node:path';

/**
 * 画像の保存先と受け付けるもの
 * - 保存先のフォルダは UPLOAD_DIR（Docker では、ソースのフォルダの外にあるボリューム）。ないときは backend/uploads（git には入れない）
 * - 本番でバケット（S3 など）に置くときは、storage/imageStorage.ts の保存先を差し替える
 */
export default {
  dir: path.resolve(process.env.UPLOAD_DIR || 'uploads'),
  // 1 枚の大きさの上限（5MB）。スクリーンショットなら十分な大きさ
  maxBytes: 5 * 1024 * 1024,
};
