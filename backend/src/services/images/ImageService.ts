import { randomUUID } from 'node:crypto';
import prisma from '../../db/prisma.js';
import uploadConfig from '../../config/upload-config.js';
import { BadRequestException, NotFoundException, UnauthorizedException } from '../../error.exceptions.js';
import { IMAGE_TYPES, type ImageData } from '../../schemas/image.schema.js';
import { createLocalImageStorage, type ImageStorage } from '../../storage/imageStorage.js';
import type { TokenPayload } from '../auth/AuthService.js';

type ImageType = ImageData['mimeType'];

// DB の種類の文字列を、受け付ける種類に絞る（as を使わずに型を付けるため）
const toImageType = (value: string) => IMAGE_TYPES.find((type) => type === value);

const startsWith = (data: Buffer, bytes: number[], offset = 0) =>
  data.length >= offset + bytes.length && bytes.every((byte, index) => data[offset + index] === byte);

const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

/**
 * 中身の先頭のバイト（ファイルの印）から、画像の種類を決める。どれでもなければ undefined
 * 送られてきた Content-Type やファイル名は書き換えられるので信じない（画像と言って HTML を送られても、画像として扱わない）
 */
export const detectImageType = (data: Buffer): ImageType | undefined => {
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith(data, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(data, ascii('GIF87a')) || startsWith(data, ascii('GIF89a'))) return 'image/gif';
  if (startsWith(data, ascii('RIFF')) && startsWith(data, ascii('WEBP'), 8)) return 'image/webp';
  return undefined;
};

/**
 * 本文に貼る画像
 * - 情報（持ち主・種類・大きさ）は DB、中身は保存先（storage）に置く
 * - 読むときは、トークンのユーザーの画像だけ。他人の画像・ない画像は、どちらも 404
 */
class ImageService {
  constructor(private readonly storage: ImageStorage = createLocalImageStorage()) {}

  // トークンのユーザー ID（認証を通っていなければ 401。authenticate を通るルートでは起きない）
  private userIdOf(payload: TokenPayload | undefined): number {
    if (!payload) throw new UnauthorizedException();
    return payload.userId;
  }

  async upload(payload: TokenPayload | undefined, data: Buffer): Promise<ImageData> {
    const authorId = this.userIdOf(payload);
    if (data.length === 0) throw new BadRequestException('画像が空です');
    if (data.length > uploadConfig.maxBytes) throw new BadRequestException('画像は 5MB までです');
    const mimeType = detectImageType(data);
    if (!mimeType) throw new BadRequestException('PNG・JPEG・GIF・WebP の画像だけを貼れます');

    // ファイルの名前は、サーバーが作る UUID（ユーザーの付けた名前は使わない）
    const id = randomUUID();
    await this.storage.save(id, data);
    try {
      await prisma.image.create({ data: { id, mimeType, size: data.length, authorId } });
    } catch (error) {
      // DB に入れられなかったら、置いたファイルも消す（どこからも指されないファイルを残さない）
      await this.storage.remove(id);
      throw error;
    }
    return { id, mimeType, size: data.length };
  }

  async read(payload: TokenPayload | undefined, id: string): Promise<{ contentType: ImageType; data: Buffer }> {
    const image = await prisma.image.findFirst({ where: { id, authorId: this.userIdOf(payload) } });
    const mimeType = image ? toImageType(image.mimeType) : undefined;
    if (!image || !mimeType) throw new NotFoundException('画像が見つかりません');
    const data = await this.storage.read(image.id);
    if (!data) throw new NotFoundException('画像が見つかりません');
    return { contentType: mimeType, data };
  }
}

export default ImageService;
