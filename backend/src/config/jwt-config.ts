import type { Algorithm, Secret, SignOptions } from 'jsonwebtoken';

// トークンの署名に使う鍵。公開リポジトリなのでコードには書かず、環境変数（backend/.env）から読む
// .env になければ npm run env:setup でランダムな値を作る（Docker の起動時にも自動で実行される）
const secret = process.env.JWT_SECRET;
// 短い値は総当たりで当てられるため、32 文字以上を必須にする。足りなければ起動しない
if (!secret || secret.length < 32) {
  throw new Error(
    'JWT_SECRET が設定されていないか、短すぎます（32 文字以上）。backend で npm run env:setup を実行してください'
  );
}

// 署名と検証で使うアルゴリズム。検証でもこれだけを受け付ける
const algorithm: Algorithm = 'HS256';

const config: { jwt: { secret: Secret; algorithm: Algorithm; options: SignOptions } } = {
  jwt: {
    secret,
    algorithm,
    options: {
      algorithm,
      expiresIn: '10m',
    },
  },
};

export default config;
