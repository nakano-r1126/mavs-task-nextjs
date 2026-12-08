// backend/.env を環境変数に読み込む（JWT_SECRET など）。他の import より先に読み込むため、一番上に置く
// docker-compose.yml の environment で渡した値（DATABASE_URL）は上書きしない
import 'dotenv/config';
import { createApp } from './app.js';
import ImageService from './services/images/ImageService.js';

// 起動のたびに、使われていない画像を消す（理由は ImageService の cleanupUnused）
// リクエストを受け付ける前に行う（上げている途中の画像を「DB に行がないファイル」と見ないように）
// 失敗しても API は起動する（掃除は次の起動でもできる）
try {
  const removed = await new ImageService().cleanupUnused();
  console.log(`使われていない画像を消しました（DB の行 ${removed.images} 件、ファイル ${removed.files} 件）`);
} catch (error) {
  console.error('使われていない画像を消せませんでした', error);
}

// サーバ起動（アプリの組み立ては app.ts）
createApp().listen(3001, '0.0.0.0', () => {
  console.log('API Server Start');
});
