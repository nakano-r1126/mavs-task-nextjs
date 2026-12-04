import jwt from 'jsonwebtoken';
import config from '../../config/jwt-config.js';
import crypto from 'crypto';

// JWT に入れる情報
export type TokenPayload = {
  email: string;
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
  createToken(email: string): string {
    const payload: TokenPayload = {
      email: email,
    };
    const token = jwt.sign(payload, config.jwt.secret, config.jwt.options);
    return token;
  }

  /**
   * jwtトークンチェック
   * @param params
   */
  checkToken(token: string): TokenPayload {
    // 受け付けるアルゴリズムを指定する（トークン側で別のアルゴリズムを名乗られても受け付けない）
    const decoded = jwt.verify(token, config.jwt.secret, { algorithms: [config.jwt.algorithm] });
    if (typeof decoded === 'string' || typeof decoded.email !== 'string') {
      throw new Error('Invalid token payload');
    }
    return { email: decoded.email };
  }
}

export default AuthService;
