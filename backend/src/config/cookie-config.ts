import type { CookieOptions } from 'express';
import config from './jwt-config.js';

// トークンを入れる Cookie の名前
export const tokenCookieName = 'token';

// トークンの Cookie の設定。発行と削除で同じ設定を使う（path などが違うと、ブラウザが別の Cookie として扱い消せないため）
export const tokenCookieOptions: CookieOptions = {
  // JavaScript から読めなくする（XSS でトークンを盗まれないように）
  httpOnly: true,
  // 他のサイトからのリクエストには付けない（CSRF 対策）
  sameSite: 'lax',
  // 本番（HTTPS）では、暗号化された通信でだけ送る
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

// 発行するときだけ付ける有効期限（ミリ秒）。トークンの有効期限と同じにする
export const tokenCookieMaxAge = config.jwt.expiresInSeconds * 1000;
