import type { Algorithm, Secret, SignOptions } from 'jsonwebtoken';
import { z } from '../openapi/zod.js';

// トークンの署名に使う鍵。公開リポジトリなのでコードには書かず、環境変数（backend/.env）から読む
// .env になければ npm run env:setup でランダムな値を作る（Docker の起動時にも自動で実行される）
const secret = process.env.JWT_SECRET;
// 短い値は総当たりで当てられるため、32 文字以上を必須にする。足りなければ起動しない
if (!secret || secret.length < 32) {
  throw new Error(
    'JWT_SECRET が設定されていないか、短すぎます（32 文字以上）。backend で npm run env:setup を実行してください'
  );
}

// トークンの有効期限（秒）。設定がなければ 1 時間
// ログインが必要な API を呼ぶたびに発行し直すので、「最後に操作してから」この時間で切れる
// 動きを確かめるときは backend/.env で TOKEN_EXPIRES_IN=60 などにする
const expiresIn = z.coerce
  .number()
  .int()
  .positive()
  .default(3600)
  .safeParse(process.env.TOKEN_EXPIRES_IN || undefined);
if (!expiresIn.success) {
  throw new Error('TOKEN_EXPIRES_IN は 1 以上の整数（秒）で指定してください');
}

// 署名と検証で使うアルゴリズム。検証でもこれだけを受け付ける
const algorithm: Algorithm = 'HS256';

const config: { jwt: { secret: Secret; algorithm: Algorithm; expiresInSeconds: number; options: SignOptions } } = {
  jwt: {
    secret,
    algorithm,
    // Cookie の有効期限も、この値から作る（トークンと Cookie の期限をずらさないため）
    expiresInSeconds: expiresIn.data,
    options: {
      algorithm,
      expiresIn: expiresIn.data,
    },
  },
};

export default config;
