import { z } from '../openapi/zod.js';

// 受け付ける画像の種類（SVG は中にスクリプトを書けるので入れない）
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const;

export const ImageType = z.enum(IMAGE_TYPES).openapi({ example: 'image/png' });

// 画像の ID（サーバーが作る UUID）
export const ImageId = z.uuid('画像の ID の形式が正しくありません').openapi({ example: '3f2c9a1e-7b4d-4e8a-9c21-5d6f0b8e1a47' });

// URL の /:id
export const ImageParams = z.object({ id: ImageId }).openapi('ImageParams');

// 画像の情報（中身は含まない）
export const Image = z
  .object({
    id: ImageId,
    mimeType: ImageType.openapi({ description: '中身の先頭のバイトから決めた種類' }),
    size: z.number().int().openapi({ description: '大きさ（バイト）', example: 182000 }),
  })
  .openapi('Image');

export type ImageData = z.infer<typeof Image>;

// POST /images の入力：画像のバイト列そのもの（express.raw() が Buffer にする）
// 送られてきた Content-Type が画像でなければ Buffer にならないので、ここで 400 になる
export const UploadImageBody = z.instanceof(Buffer, { error: '画像（PNG・JPEG・GIF・WebP）をそのまま送ってください' });

// POST /images の出力
export const UploadImageResponse = Image.openapi('UploadImageResponse');

// GET /images/:id の出力：画像の中身と種類（JSON ではなく、画像そのものを返す）
export const ImageFile = z.object({ contentType: ImageType, data: z.instanceof(Buffer) });
