import type { components } from "./api";

// 上げた画像の情報（POST /images の出力。バックエンドの OpenAPI から生成した型）
export type UploadedImage = components["schemas"]["UploadImageResponse"];
