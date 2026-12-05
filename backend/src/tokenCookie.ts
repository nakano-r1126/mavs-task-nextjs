import type { Request, Response } from 'express';
import { tokenCookieMaxAge, tokenCookieName, tokenCookieOptions } from './config/cookie-config.js';
import AuthService from './services/auth/AuthService.js';

const authService = new AuthService();

// トークンの Cookie の読み書き。Cookie の名前と設定は、ここ（と config/cookie-config.ts）にだけ書く

/**
 * トークンを発行して Cookie に入れる（サインインしたとき・ログインが必要な API を呼んだとき）
 */
export const setTokenCookie = (res: Response, userId: number) => {
  res.cookie(tokenCookieName, authService.createToken(userId), { ...tokenCookieOptions, maxAge: tokenCookieMaxAge });
};

/**
 * トークンの Cookie を消す（サインアウトしたとき）
 */
export const clearTokenCookie = (res: Response) => {
  res.clearCookie(tokenCookieName, tokenCookieOptions);
};

/**
 * 届いたリクエストの Cookie からトークンを取り出す。なければ空文字
 */
export const readTokenCookie = (req: Request): string => {
  const token: unknown = req.cookies[tokenCookieName];
  return typeof token === 'string' ? token : '';
};
