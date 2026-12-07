import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BadGatewayException, BadRequestException, NotFoundException } from '../../error.exceptions.js';
import YoutubeService from './YoutubeService.js';

// 外部（YouTube）へは本当には取りに行かない。fetch をモックにして、どこへ・どう取りに行くかを確かめる
// （取りに行く先が決まった場所だけであることは、SSRF を防ぐためのいちばん大事なルールなので、例外として単体テストを書く）
const fetchMock = vi.fn<typeof fetch>();

const VIDEO_ID = 'dQw4w9WgXcQ';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

const jsonResponse = (value: unknown) => new Response(JSON.stringify(value), { status: 200 });
const oembed = (title = '動画のタイトル', author = 'チャンネル') => jsonResponse({ title, author_name: author, html: '<iframe>' });

// oEmbed とサムネイルの返事を、呼ばれた URL で振り分ける
const respond = (handlers: { oembed: () => Response | Promise<Response>; thumbnail: () => Response | Promise<Response> }) =>
  fetchMock.mockImplementation(async (input) => {
    const url = new URL(String(input));
    return url.hostname === 'i.ytimg.com' ? handlers.thumbnail() : handlers.oembed();
  });

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('取りに行く先', () => {
  it('決まった 2 か所（www.youtube.com の oEmbed と i.ytimg.com）だけへ、転送をたどらずに取りに行く', async () => {
    respond({ oembed: () => oembed(), thumbnail: () => new Response(JPEG) });

    await new YoutubeService().getVideo(VIDEO_ID);

    const urls = fetchMock.mock.calls.map(([input]) => new URL(String(input)));
    expect(urls.map((url) => `${url.origin}${url.pathname}`)).toEqual([
      'https://www.youtube.com/oembed',
      `https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`,
    ]);
    // oEmbed に渡す動画の URL も、サーバーが ID から組み立てる
    expect(urls[0].searchParams.get('url')).toBe(`https://www.youtube.com/watch?v=${VIDEO_ID}`);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init?.redirect).toBe('error');
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it.each(['abc', 'dQw4w9WgXcQx', 'dQw4w9WgX/Q', '../../etc/p', 'localhost:5'])(
    'ID の形が違えば（%s）400 で、どこへも取りに行かない',
    async (videoId) => {
      await expect(new YoutubeService().getVideo(videoId)).rejects.toBeInstanceOf(BadRequestException);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );
});

describe('返す中身', () => {
  it('タイトル・チャンネルの名前と、サムネイルを data: URL にして返す', async () => {
    respond({ oembed: () => oembed(), thumbnail: () => new Response(JPEG) });

    const video = await new YoutubeService().getVideo(VIDEO_ID);

    expect(video).toEqual({
      videoId: VIDEO_ID,
      title: '動画のタイトル',
      author: 'チャンネル',
      thumbnail: `data:image/jpeg;base64,${Buffer.from(JPEG).toString('base64')}`,
    });
  });

  it('タイトルの制御文字を消し、長すぎるものは切る', async () => {
    respond({ oembed: () => oembed(`a\u0000b\nc${'x'.repeat(300)}`, 'ch\u0007'), thumbnail: () => new Response(JPEG) });

    const video = await new YoutubeService().getVideo(VIDEO_ID);

    expect(video.title.startsWith('a b c')).toBe(true);
    expect(video.title).toHaveLength(200);
    expect(video.author).toBe('ch');
  });

  it('サムネイルが JPEG でない（HTML・SVG など）なら、サムネイルは null（カードは出す）', async () => {
    respond({ oembed: () => oembed(), thumbnail: () => new Response('<svg onload="alert(1)"></svg>') });

    const video = await new YoutubeService().getVideo(VIDEO_ID);

    expect(video.thumbnail).toBeNull();
    expect(video.title).toBe('動画のタイトル');
  });

  it('サムネイルが取れなくても、サムネイルを null にしてカードは出す', async () => {
    respond({ oembed: () => oembed(), thumbnail: () => new Response('', { status: 404 }) });

    expect((await new YoutubeService().getVideo(VIDEO_ID)).thumbnail).toBeNull();
  });

  it('同じ動画は覚えておき、2 回目は YouTube へ取りに行かない', async () => {
    respond({ oembed: () => oembed(), thumbnail: () => new Response(JPEG) });
    const service = new YoutubeService();

    await service.getVideo(VIDEO_ID);
    await service.getVideo(VIDEO_ID);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('うまく取れないとき', () => {
  it.each([400, 401, 403, 404])('oEmbed が %i（ない・非公開の動画）なら 404', async (status) => {
    respond({ oembed: () => new Response('', { status }), thumbnail: () => new Response(JPEG) });

    await expect(new YoutubeService().getVideo(VIDEO_ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('YouTube が 500 なら 502', async () => {
    respond({ oembed: () => new Response('', { status: 500 }), thumbnail: () => new Response(JPEG) });

    await expect(new YoutubeService().getVideo(VIDEO_ID)).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('つながらない・時間切れ・転送されたら 502', async () => {
    respond({ oembed: () => Promise.reject(new TypeError('fetch failed')), thumbnail: () => new Response(JPEG) });

    await expect(new YoutubeService().getVideo(VIDEO_ID)).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('返事が大きすぎたら（64KB を超える）、読むのをやめて 502', async () => {
    const big = JSON.stringify({ title: 'x'.repeat(70 * 1024), author_name: 'a' });
    respond({ oembed: () => new Response(big), thumbnail: () => new Response(JPEG) });

    await expect(new YoutubeService().getVideo(VIDEO_ID)).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('返事の形が違えば 502', async () => {
    respond({ oembed: () => jsonResponse({ unexpected: true }), thumbnail: () => new Response(JPEG) });

    await expect(new YoutubeService().getVideo(VIDEO_ID)).rejects.toBeInstanceOf(BadGatewayException);
  });
});
