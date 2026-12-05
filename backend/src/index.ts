// backend/.env を環境変数に読み込む（JWT_SECRET など）。他の import より先に読み込むため、一番上に置く
// docker-compose.yml の environment で渡した値（DATABASE_URL）は上書きしない
import 'dotenv/config';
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

void (async () => {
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

  // サーバ起動
  app.listen(3001, '0.0.0.0', () => {
    console.log('API Server Start');
  });
})();
