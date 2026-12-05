import AuthService from '../services/auth/AuthService.js';

// API テストで使う、ログインした状態の Cookie（本物の AuthService でトークンを作る）
export const tokenCookieOf = (userId: number) => `token=${new AuthService().createToken(userId)}`;

// レスポンスの Set-Cookie ヘッダーを配列で取り出す（supertest では、ないときは undefined）
export const setCookiesOf = (headers: Record<string, unknown>): string[] => {
  const value = headers['set-cookie'];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  return typeof value === 'string' ? [value] : [];
};
