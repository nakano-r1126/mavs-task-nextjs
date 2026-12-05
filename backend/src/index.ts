// backend/.env を環境変数に読み込む（JWT_SECRET など）。他の import より先に読み込むため、一番上に置く
// docker-compose.yml の environment で渡した値（DATABASE_URL）は上書きしない
import 'dotenv/config';
import { createApp } from './app.js';

// サーバ起動（アプリの組み立ては app.ts）
createApp().listen(3001, '0.0.0.0', () => {
  console.log('API Server Start');
});
