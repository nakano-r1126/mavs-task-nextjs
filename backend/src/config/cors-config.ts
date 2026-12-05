import type { CorsOptions } from 'cors';
import { z } from '../openapi/zod.js';

// API を呼んでよいフロントのオリジン。設定がなければローカル開発の Next.js
// Cookie 付きのリクエストでは、ブラウザが「*（どこからでも）」を認めないので、オリジンをはっきり書く
const origin = z.url().default('http://localhost:3000').safeParse(process.env.FRONTEND_ORIGIN || undefined);
if (!origin.success) {
  throw new Error('FRONTEND_ORIGIN は URL（例：http://localhost:3000）で指定してください');
}

const corsOptions: CorsOptions = {
  origin: origin.data,
  // Cookie 付きのリクエストを受け付け、そのレスポンスをフロントに読ませる
  credentials: true,
};

export default corsOptions;
