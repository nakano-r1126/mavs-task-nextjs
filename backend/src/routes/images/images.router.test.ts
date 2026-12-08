import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { BadRequestException, NotFoundException } from '../../error.exceptions.js';
import { tokenCookieOf } from '../../test/auth.js';

// 画像の中身の確かめと保存は ImageService.test.ts。ここでは HTTP の動き（認証・本文の受け取り方・返し方）を見る
const imageService = vi.hoisted(() => ({ upload: vi.fn(), read: vi.fn() }));
vi.mock('../../services/images/ImageService.js', () => ({
  default: class {
    upload = imageService.upload;
    read = imageService.read;
  },
}));

const app = createApp();
const cookie = tokenCookieOf(1);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const id = '3f2c9a1e-7b4d-4e8a-9c21-5d6f0b8e1a47';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('POST /images', () => {
  it('Cookie がなければ 401 で、受け取らない', async () => {
    const response = await request(app).post('/images').set('Content-Type', 'image/png').send(PNG);

    expect(response.status).toBe(401);
    expect(imageService.upload).not.toHaveBeenCalled();
  });

  it('画像のバイト列をそのままサービスに渡し、201 で情報を返す', async () => {
    imageService.upload.mockResolvedValue({ id, mimeType: 'image/png', size: PNG.length });

    const response = await request(app).post('/images').set('Cookie', cookie).set('Content-Type', 'image/png').send(PNG);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id, mimeType: 'image/png', size: PNG.length });
    expect(imageService.upload).toHaveBeenCalledWith({ userId: 1 }, PNG);
  });

  it.each(['application/json', 'image/svg+xml', 'text/html'])(
    'Content-Type が受け付ける画像でない（%s）なら 400 で、サービスを呼ばない',
    async (type) => {
      const response = await request(app).post('/images').set('Cookie', cookie).set('Content-Type', type).send('{}');

      expect(response.status).toBe(400);
      expect(imageService.upload).not.toHaveBeenCalled();
    }
  );

  it('5MB を超えたら 413 で、サービスを呼ばない', async () => {
    const big = Buffer.alloc(5 * 1024 * 1024 + 1);

    const response = await request(app).post('/images').set('Cookie', cookie).set('Content-Type', 'image/png').send(big);

    expect(response.status).toBe(413);
    expect(response.body).toEqual({ message: '送ったデータが大きすぎます' });
    expect(imageService.upload).not.toHaveBeenCalled();
  });

  it('サービスの 400（中身が画像でない）を返す', async () => {
    imageService.upload.mockRejectedValue(new BadRequestException('PNG・JPEG・GIF・WebP の画像だけを貼れます'));

    const response = await request(app).post('/images').set('Cookie', cookie).set('Content-Type', 'image/png').send(Buffer.from('<svg>'));

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('PNG・JPEG・GIF・WebP の画像だけを貼れます');
  });
});

describe('GET /images/:id', () => {
  it('Cookie がなければ 401', async () => {
    const response = await request(app).get(`/images/${id}`);

    expect(response.status).toBe(401);
    expect(imageService.read).not.toHaveBeenCalled();
  });

  it('画像そのものを、その種類で返す。共有のキャッシュに置かせず、同じサイトの画面からだけ読める', async () => {
    imageService.read.mockResolvedValue({ contentType: 'image/png', data: PNG });

    const response = await request(app).get(`/images/${id}`).set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('image/png');
    expect(response.headers['cache-control']).toBe('private, max-age=3600');
    expect(response.headers['cross-origin-resource-policy']).toBe('same-site');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.body).toEqual(PNG);
    expect(imageService.read).toHaveBeenCalledWith({ userId: 1 }, id);
  });

  it('ID が UUID でなければ 400 で、サービスを呼ばない', async () => {
    const response = await request(app).get('/images/..%2F..%2Fetc%2Fpasswd').set('Cookie', cookie);

    expect(response.status).toBe(400);
    expect(imageService.read).not.toHaveBeenCalled();
  });

  it('他人の画像・ない画像は 404（JSON のエラー）', async () => {
    imageService.read.mockRejectedValue(new NotFoundException('画像が見つかりません'));

    const response = await request(app).get(`/images/${id}`).set('Cookie', cookie);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: '画像が見つかりません' });
  });
});
