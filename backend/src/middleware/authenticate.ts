import type { NextFunction, Request, Response } from 'express';
import AuthService from '../services/auth/AuthService.js';

const authService = new AuthService();

/**
 * Token認証チェック
 */
const authenticate = function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization ?? '';
    const decoded = authService.checkToken(token);
    req.jwtPayload = decoded;
    next();
  } catch (err) {
    return res.status(401).json({
      message: 'Not authenticated',
    });
  }
};

export default authenticate;
