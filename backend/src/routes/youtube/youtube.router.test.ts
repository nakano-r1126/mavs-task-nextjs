import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { BadGatewayException, NotFoundException } from '../../error.exceptions.js';
import { tokenCookieOf } from '../../test/auth.js';

// 外部（YouTube）へ取りに行く YoutubeService はモックにする（取りに行く先の確かめは YoutubeService.test.ts）
const youtubeService = vi.hoisted(() => ({ getVideo: vi.fn() }));
vi.mock('../../services/youtube/YoutubeService.js', () => ({
  default: class {
    getVideo = youtubeService.getVideo;
  },
}));

const app = createApp();
const cookie = tokenCookieOf(1);
const video = { videoId: 'dQw4w9WgXcQ', title: '動画', author: 'チャンネル', thumbnail: null };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /youtube/videos/:videoId', () => {
  it('Cookie がなければ 401 で、YouTube へ取りに行かない', async () => {
    const response = await request(app).get('/youtube/videos/dQw4w9WgXcQ');

    expect(response.status).toBe(401);
    expect(youtubeService.getVideo).not.toHaveBeenCalled();
  });

  it('動画の情報を返す。スキーマにない項目は返さない', async () => {
    youtubeService.getVideo.mockResolvedValue({ ...video, html: '<iframe>' });

    const response = await request(app).get('/youtube/videos/dQw4w9WgXcQ').set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(video);
    expect(youtubeService.getVideo).toHaveBeenCalledWith('dQw4w9WgXcQ');
  });

  it('ID の形が違えば 400 で、YouTube へ取りに行かない（細かい形は YoutubeService.test.ts）', async () => {
    const response = await request(app).get('/youtube/videos/localhost:5432').set('Cookie', cookie);

    expect(response.status).toBe(400);
    expect(response.body.issues[0].path).toBe('params.videoId');
    expect(youtubeService.getVideo).not.toHaveBeenCalled();
  });

  it.each([
    [404, new NotFoundException('動画が見つかりません（非公開・削除された動画など）')],
    [502, new BadGatewayException('YouTube から情報を取れませんでした')],
  ])('サービスの例外を %i にする', async (status, error) => {
    youtubeService.getVideo.mockRejectedValue(error);

    const response = await request(app).get('/youtube/videos/dQw4w9WgXcQ').set('Cookie', cookie);

    expect(response.status).toBe(status);
    expect(response.body).toEqual({ message: error.message });
  });
});
