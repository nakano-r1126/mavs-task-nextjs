import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedException } from '../error.exceptions.js';
import AuthService from '../services/auth/AuthService.js';

const authService = new AuthService();

/**
 * Token認証チェック
 * トークンがない・無効・期限切れなら 401（共通のエラー処理に任せる）
 */
const authenticate = function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization ?? '';
    req.jwtPayload = authService.checkToken(token);
    next();
  } catch {
    next(new UnauthorizedException('トークンがないか、無効です。サインインし直してください'));
  }
};

export default authenticate;
