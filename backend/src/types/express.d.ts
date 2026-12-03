import type { TokenPayload } from '../services/auth/AuthService.js';

// authenticate ミドルウェアが req.jwtPayload に入れるトークンの中身
declare global {
  namespace Express {
    interface Request {
      jwtPayload?: TokenPayload;
    }
  }
}

export {};
