import { describe, expect, it } from 'vitest';
import { SigninBody } from './auth.schema.js';

// サインインの入力のバリデーション（ルールの細部）。出力（本文にトークンを入れない、Cookie）は API テストで確かめる

describe('サインインの入力のバリデーション（SigninBody）', () => {
  it('メールアドレスとパスワードがあれば通る', () => {
    expect(SigninBody.safeParse({ email: 'sample@test.com', password: 'password' }).success).toBe(true);
  });

  it.each([['sample'], ['sample@'], ['@test.com']])('メールアドレスが "%s" ならエラー', (email) => {
    const result = SigninBody.safeParse({ email, password: 'password' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('メールアドレスの形式が正しくありません');
  });

  it('メールアドレスが空なら「入力してください」', () => {
    const result = SigninBody.safeParse({ email: '', password: 'password' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('メールアドレスを入力してください');
  });

  it('パスワードが空ならエラー', () => {
    const result = SigninBody.safeParse({ email: 'sample@test.com', password: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('パスワードを入力してください');
  });
});
