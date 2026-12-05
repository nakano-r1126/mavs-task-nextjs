import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedException } from '../error.exceptions.js';
import AuthService from '../services/auth/AuthService.js';
import { readTokenCookie, setTokenCookie } from '../tokenCookie.js';

const authService = new AuthService();

/**
 * Token認証チェック
 * - Cookie のトークンを検証し、req.jwtPayload にユーザー ID を入れる
 * - 有効なら、期限を延ばしたトークンを Cookie で発行し直す（操作している間はログインが続く）
 * - トークンがない・無効・期限切れなら 401（共通のエラー処理に任せる）
 */
const authenticate = function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    req.jwtPayload = authService.checkToken(readTokenCookie(req));
  } catch {
    next(new UnauthorizedException('ログインしていないか、ログインの有効期限が切れました。サインインし直してください'));
    return;
  }
  setTokenCookie(res, req.jwtPayload.userId);
  next();
};

export default authenticate;
