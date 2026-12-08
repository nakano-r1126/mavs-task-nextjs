import { createApiRouter } from '../apiRouter.js';
import uploadConfig from '../../config/upload-config.js';
import { IMAGE_TYPES, ImageFile, ImageParams, UploadImageBody, UploadImageResponse } from '../../schemas/image.schema.js';
import ImageService from '../../services/images/ImageService.js';

const imageService = new ImageService();

const { router, route } = createApiRouter({
  basePath: '/images',
  tag: {
    name: 'images',
    description: '本文に貼る画像（ログイン中のユーザーの画像だけを扱う）。情報は DB、中身は保存先（ローカルでは Docker のボリューム）に置く',
  },
});

/**
 * 画像を上げる
 */
route(
  {
    method: 'post',
    path: '/',
    summary: '画像を上げる',
    description:
      '画像のバイト列をそのまま本文で送る（multipart ではない）。種類は中身の先頭のバイトで確かめ、PNG・JPEG・GIF・WebP だけを受け付ける（SVG は受け付けない）。5MB まで。本文の JSON には、返した id だけを書く',
    auth: true,
    request: { body: UploadImageBody },
    rawBody: { contentTypes: IMAGE_TYPES, maxBytes: uploadConfig.maxBytes, description: '画像のバイト列' },
    response: UploadImageResponse,
    status: 201,
    responseDescription: '上げた画像の情報',
  },
  async ({ body }, { jwtPayload }) => imageService.upload(jwtPayload, body)
);

/**
 * 画像を見る
 */
route(
  {
    method: 'get',
    path: '/:id',
    summary: '画像を取得する',
    description:
      '画像そのものを返す（画面の <img> から読む。Cookie はブラウザが付ける）。自分の画像だけ。他人の画像・ない画像は 404',
    auth: true,
    request: { params: ImageParams },
    response: ImageFile,
    file: { contentTypes: IMAGE_TYPES, description: '画像そのもの' },
    errors: [404],
  },
  async ({ params }, { jwtPayload }) => imageService.read(jwtPayload, params.id)
);

export default router;
