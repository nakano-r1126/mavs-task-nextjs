import type { components } from "./api";

// YouTube の動画のカードの情報（GET /youtube/videos/:videoId の出力。バックエンドの OpenAPI から生成した型）
export type YoutubeVideo = components["schemas"]["YoutubeVideoResponse"];
