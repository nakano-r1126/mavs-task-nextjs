import jwt from 'jsonwebtoken';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AuthService from './AuthService.js';

// vitest.config.ts で入れたテスト用の鍵
const secret = 'test-secret-only-for-unit-tests-0123456789';
const authService = new AuthService();

describe('AuthService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('createToken / checkToken', () => {
    it('発行したトークンを検証すると、同じユーザー ID が取り出せる', () => {
      const token = authService.createToken(42);
      expect(authService.checkToken(token)).toEqual({ userId: 42 });
    });

    it('トークンの中身はユーザー ID（sub）だけで、メールアドレスなどは入らない', () => {
      const payload = jwt.decode(authService.createToken(1));
      expect(payload).toEqual({ sub: '1', iat: expect.any(Number), exp: expect.any(Number) });
    });

    it('有効期限は TOKEN_EXPIRES_IN（テストでは 3600 秒）', () => {
      const payload = jwt.decode(authService.createToken(1));
      if (payload === null || typeof payload === 'string') throw new Error('トークンを読めない');
      expect(payload.exp).toBe(Number(payload.iat) + 3600);
    });

    it('有効期限を過ぎたトークンは受け付けない', () => {
      vi.useFakeTimers();
      const token = authService.createToken(1);
      // 1 時間と 1 秒進める
      vi.advanceTimersByTime((3600 + 1) * 1000);
      expect(() => authService.checkToken(token)).toThrow();
    });

    it('有効期限の直前なら受け付ける', () => {
      vi.useFakeTimers();
      const token = authService.createToken(1);
      vi.advanceTimersByTime((3600 - 1) * 1000);
      expect(authService.checkToken(token)).toEqual({ userId: 1 });
    });
  });

  describe('checkToken が受け付けないトークン', () => {
    it('空文字（Cookie がない）', () => {
      expect(() => authService.checkToken('')).toThrow();
    });

    it('中身を書き換えたトークン（署名が合わない）', () => {
      const [header, , signature] = authService.createToken(1).split('.');
      // sub を 2（他のユーザー）に書き換える
      const payload = Buffer.from(JSON.stringify({ sub: '2', iat: 0, exp: 9999999999 })).toString('base64url');
      expect(() => authService.checkToken(`${header}.${payload}.${signature}`)).toThrow();
    });

    it('別の鍵で署名したトークン', () => {
      const token = jwt.sign({}, 'another-secret-0123456789-0123456789', { subject: '1', expiresIn: 3600 });
      expect(() => authService.checkToken(token)).toThrow();
    });

    it('署名なし（alg: none）のトークン', () => {
      const token = jwt.sign({}, '', { algorithm: 'none', subject: '1' });
      expect(() => authService.checkToken(token)).toThrow();
    });

    it('HS256 以外のアルゴリズムで署名したトークン', () => {
      const token = jwt.sign({}, secret, { algorithm: 'HS512', subject: '1', expiresIn: 3600 });
      expect(() => authService.checkToken(token)).toThrow();
    });

    it.each([
      { label: 'sub がない', options: {} },
      { label: 'sub が数値でない', options: { subject: 'abc' } },
      { label: 'sub が 0', options: { subject: '0' } },
      { label: 'sub が負の数', options: { subject: '-1' } },
      { label: 'sub が小数', options: { subject: '1.5' } },
    ])('正しく署名されていても、$label', ({ options }) => {
      const token = jwt.sign({}, secret, { algorithm: 'HS256', expiresIn: 3600, ...options });
      expect(() => authService.checkToken(token)).toThrow();
    });
  });

  describe('hashPassword / verifyPassword', () => {
    it('ハッシュは bcrypt の形式で、元のパスワードは含まない', async () => {
      const hash = await authService.hashPassword('password');
      expect(hash).toMatch(/^\$2[aby]\$10\$/);
      expect(hash).not.toContain('password');
    });

    it('同じパスワードでも、ソルトが違うので毎回違うハッシュになる', async () => {
      expect(await authService.hashPassword('password')).not.toBe(await authService.hashPassword('password'));
    });

    it('正しいパスワードなら true、違えば false', async () => {
      const hash = await authService.hashPassword('password');
      expect(await authService.verifyPassword('password', hash)).toBe(true);
      expect(await authService.verifyPassword('Password', hash)).toBe(false);
      expect(await authService.verifyPassword('', hash)).toBe(false);
    });
  });
});
