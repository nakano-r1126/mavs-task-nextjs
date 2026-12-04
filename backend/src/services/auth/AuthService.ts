import jwt from 'jsonwebtoken';
import config from '../../config/jwt-config.js';
import crypto from 'crypto';

// トークンから取り出す情報（誰のトークンか）
// JWT には、ユーザー ID だけを標準の sub（subject）に入れる。email は変わりうるうえ、
// トークンの中身は誰でも読めるので、個人情報（メールアドレス）は入れない
export type TokenPayload = {
  userId: number;
};

// AuthServiceクラス
class AuthService {
  /**
   * パスワードをSHA-256でハッシュ化する
   * @param params
   */
  hashSha256(string: string): string {
    const hash = crypto.createHash('sha256');
    hash.update(string);
    return hash.digest('hex');
  }

  /**
   * jwtトークン発行
   * @param params
   */
  createToken(userId: number): string {
    // sub は文字列と決まっているので、ID を文字列にして入れる
    return jwt.sign({}, config.jwt.secret, { ...config.jwt.options, subject: String(userId) });
  }

  /**
   * jwtトークンチェック
   * @param params
   */
  checkToken(token: string): TokenPayload {
    // 受け付けるアルゴリズムを指定する（トークン側で別のアルゴリズムを名乗られても受け付けない）
    const decoded = jwt.verify(token, config.jwt.secret, { algorithms: [config.jwt.algorithm] });
    // sub が正の整数（ユーザー ID）でなければ、このアプリが発行したトークンではない
    const userId = typeof decoded === 'string' ? NaN : Number(decoded.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Invalid token payload');
    }
    return { userId };
  }
}

export default AuthService;
