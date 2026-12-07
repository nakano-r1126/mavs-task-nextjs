import { z } from '../../openapi/zod.js';
import { YoutubeVideoId, type YoutubeVideoData } from '../../schemas/youtube.schema.js';
import { BadGatewayException, BadRequestException, NotFoundException } from '../../error.exceptions.js';

/**
 * YouTube の動画のカードに出す情報（タイトル・チャンネルの名前・サムネイル）を取る
 *
 * 安全のための決まり
 * - 取りに行く先は、下の 2 つの決まった場所だけ。URL はサーバーが動画の ID から組み立てる
 *   （貼られた URL そのものへは取りに行かないので、社内や手元のサーバーへ取りに行かせる攻撃（SSRF）ができない）
 * - 転送（リダイレクト）はたどらない。5 秒で打ち切り、読む大きさにも上限を付ける
 * - サムネイルは、中身の先頭のバイトで JPEG かを確かめる（画像のふりをした別のものを渡さないため）
 */

// 動画の情報（oEmbed という、YouTube が公開している API。タイトルとチャンネルの名前を JSON で返す）
const oembedUrl = (videoId: string) => {
  const url = new URL('https://www.youtube.com/oembed');
  url.searchParams.set('url', `https://www.youtube.com/watch?v=${videoId}`);
  url.searchParams.set('format', 'json');
  return url;
};

// サムネイル（480×360 の JPEG）
const thumbnailUrl = (videoId: string) => new URL(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);

const TIMEOUT_MS = 5000;
const MAX_OEMBED_BYTES = 64 * 1024;
const MAX_THUMBNAIL_BYTES = 512 * 1024;

// 取ってきた情報を覚えておく時間と数（同じ動画を開くたびに YouTube へ取りに行かないため）
const CACHE_MS = 60 * 60 * 1000;
const CACHE_LIMIT = 500;

// oEmbed の返事のうち、使う項目だけ
const OembedResponse = z.object({ title: z.string(), author_name: z.string() });

// 画面に出す文字を整える：制御文字を消し、空白をまとめ、長さを切る
const isControl = (char: string) => {
  const code = char.charCodeAt(0);
  return code < 0x20 || code === 0x7f;
};
const cleanText = (text: string, maxLength: number) =>
  Array.from(text, (char) => (isControl(char) ? ' ' : char))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);

// JPEG の先頭は FF D8 FF
const isJpeg = (bytes: Uint8Array) => bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

/**
 * 決まった URL を GET し、本文を上限の大きさまで読む
 * 上限を超えたら、そこで読むのをやめてエラーにする（大きなデータでメモリをいっぱいにされないため）
 */
const fetchLimited = async (url: URL, maxBytes: number) => {
  let response: Response;
  try {
    response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    // つながらない・5 秒を過ぎた・転送された
    throw new BadGatewayException('YouTube から情報を取れませんでした');
  }
  if (!response.ok || !response.body) return { status: response.status, bytes: undefined };

  const declared = Number(response.headers.get('content-length'));
  if (declared > maxBytes) throw new BadGatewayException('YouTube の返事が大きすぎます');

  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.byteLength;
    if (total > maxBytes) throw new BadGatewayException('YouTube の返事が大きすぎます');
    chunks.push(chunk);
  }
  return { status: response.status, bytes: Buffer.concat(chunks) };
};

class YoutubeService {
  private cache = new Map<string, { video: YoutubeVideoData; expiresAt: number }>();

  /**
   * 動画の情報を取る
   * 非公開・削除された動画などで、YouTube が情報を返さないときは 404
   */
  async getVideo(videoId: string): Promise<YoutubeVideoData> {
    // ルーターのスキーマでも確かめているが、URL を組み立てる直前にもう一度確かめる（ほかの場所から呼ばれても安全なように）
    if (!YoutubeVideoId.safeParse(videoId).success) throw new BadRequestException('動画の ID の形式が正しくありません');

    const cached = this.cache.get(videoId);
    if (cached && cached.expiresAt > Date.now()) return cached.video;

    const oembed = await fetchLimited(oembedUrl(videoId), MAX_OEMBED_BYTES);
    if (!oembed.bytes) {
      // 400・401・403・404：ない動画・非公開・埋め込みが許されていない動画
      if (oembed.status >= 400 && oembed.status < 500) {
        throw new NotFoundException('動画が見つかりません（非公開・削除された動画など）');
      }
      throw new BadGatewayException('YouTube から情報を取れませんでした');
    }

    let info: z.infer<typeof OembedResponse>;
    try {
      info = OembedResponse.parse(JSON.parse(oembed.bytes.toString('utf8')));
    } catch {
      throw new BadGatewayException('YouTube の返事を読めませんでした');
    }

    const video: YoutubeVideoData = {
      videoId,
      title: cleanText(info.title, 200),
      author: cleanText(info.author_name, 100),
      thumbnail: await this.getThumbnail(videoId),
    };

    if (this.cache.size >= CACHE_LIMIT) this.cache.clear();
    this.cache.set(videoId, { video, expiresAt: Date.now() + CACHE_MS });
    return video;
  }

  // サムネイルを data: URL にする。取れない・JPEG でないときは null（カードはサムネイルなしで出す）
  private async getThumbnail(videoId: string) {
    try {
      const { bytes } = await fetchLimited(thumbnailUrl(videoId), MAX_THUMBNAIL_BYTES);
      if (!bytes || !isJpeg(bytes)) return null;
      return `data:image/jpeg;base64,${bytes.toString('base64')}`;
    } catch {
      return null;
    }
  }
}

export default YoutubeService;
