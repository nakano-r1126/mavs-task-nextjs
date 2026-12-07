import { z } from '../openapi/zod.js';

// YouTube の動画の ID（英数字と - _ の 11 文字）
// 取りに行く先の URL は、この ID からサーバーが組み立てる。貼られた URL そのものへは取りに行かない（SSRF を防ぐため）
export const YoutubeVideoId = z
  .string('動画の ID は文字列で指定してください')
  .regex(/^[A-Za-z0-9_-]{11}$/, '動画の ID の形式が正しくありません')
  .openapi({ example: 'dQw4w9WgXcQ' });

// URL の /:videoId
export const YoutubeVideoParams = z.object({ videoId: YoutubeVideoId }).openapi('YoutubeVideoParams');

// 動画のカードに出す情報
export const YoutubeVideo = z
  .object({
    videoId: YoutubeVideoId,
    title: z.string().openapi({ example: '動画のタイトル' }),
    author: z.string().openapi({ description: '投稿したチャンネルの名前', example: 'チャンネルの名前' }),
    thumbnail: z
      .string()
      .nullable()
      .openapi({
        description:
          'サムネイルの画像（JPEG を data: URL にしたもの）。サーバーが代わりに取ってきて渡すので、ブラウザは YouTube と通信しない。取れなかったときは null',
        example: 'data:image/jpeg;base64,/9j/4AAQ...',
      }),
  })
  .openapi('YoutubeVideo');

export type YoutubeVideoData = z.infer<typeof YoutubeVideo>;

// GET /youtube/videos/:videoId の出力
export const YoutubeVideoResponse = YoutubeVideo.openapi('YoutubeVideoResponse');
