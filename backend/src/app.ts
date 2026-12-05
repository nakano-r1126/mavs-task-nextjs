import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import router from './routes/index.js';
import { buildOpenApiDocument } from './openapi/document.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import corsOptions from './config/cors-config.js';

/**
 * Express のアプリを組み立てる（サーバーの起動は index.ts）
 * 起動と分けておくと、API テスト（supertest）でポートを開かずにリクエストを送れる
 */
export const createApp = () => {
  const app = express();

  // middleware設定
  app.use(compression());
  app.use(helmet());
  // フロント（FRONTEND_ORIGIN）からの、Cookie 付きのリクエストを受け付ける
  app.use(cors(corsOptions));
  // Cookie を読んで req.cookies に入れる（トークンは Cookie で受け取る）
  app.use(cookieParser());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // ルーティング設定
  app.use('/', router);

  // API ドキュメント（zod のスキーマから自動生成）
  const openApiDocument = buildOpenApiDocument();
  app.get('/openapi.json', (req, res) => {
    res.json(openApiDocument);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

  // どのルートにも一致しないリクエストは 404、例外は共通のエラー処理へ（この 2 つは最後に置く）
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
