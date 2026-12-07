import { createApiRouter } from '../apiRouter.js';
import { YoutubeVideoParams, YoutubeVideoResponse } from '../../schemas/youtube.schema.js';
import YoutubeService from '../../services/youtube/YoutubeService.js';

const youtubeService = new YoutubeService();

const { router, route } = createApiRouter({
  basePath: '/youtube',
  tag: {
    name: 'youtube',
    description: '本文に貼った YouTube の動画のカード。サーバーが決まった場所（YouTube）だけから情報を取ってくる',
  },
});

/**
 * 動画の情報
 */
route(
  {
    method: 'get',
    path: '/videos/:videoId',
    summary: 'YouTube の動画のタイトル・チャンネルの名前・サムネイルを取得する',
    description:
      'サーバーが YouTube の公開の API（oEmbed）とサムネイルの画像を取り、まとめて返す。取りに行く URL は動画の ID からサーバーが組み立てる（貼られた URL そのものへは取りに行かない）。サムネイルは data: URL で返すので、ブラウザは YouTube と通信しない',
    auth: true,
    request: { params: YoutubeVideoParams },
    response: YoutubeVideoResponse,
    errors: [404, 502],
  },
  async ({ params }) => youtubeService.getVideo(params.videoId)
);

export default router;
