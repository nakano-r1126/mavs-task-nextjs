import { describe, expect, it } from 'vitest';
import { ChangePasswordBody, CreateUserBody, UpdateProfileBody } from './user.schema.js';

// ユーザー登録の入力のバリデーション（ルールの細部）。出力（パスワードを返さない、Cookie）は API テストで確かめる

const valid = { name: 'sample', email: 'new@test.com', password: 'password123' };
const messageOf = (input: unknown) => CreateUserBody.safeParse(input).error?.issues[0]?.message;

describe('ユーザー登録の入力のバリデーション（CreateUserBody）', () => {
  it('ユーザー名・メールアドレス・パスワードがあれば通る', () => {
    expect(CreateUserBody.parse(valid)).toEqual(valid);
  });

  it('id を送っても受け取らない（クライアントに決めさせない）', () => {
    expect(CreateUserBody.parse({ ...valid, id: 99 })).toEqual(valid);
  });

  describe('ユーザー名', () => {
    it('前後の空白は取り除く', () => {
      expect(CreateUserBody.parse({ ...valid, name: '  sample  ' }).name).toBe('sample');
    });

    it.each([
      { label: '空', name: '' },
      { label: '空白だけ', name: '   ' },
    ])('「$label」ならエラー', ({ name }) => {
      expect(messageOf({ ...valid, name })).toBe('ユーザー名を入力してください');
    });

    it('50 文字まで通り、51 文字ならエラー', () => {
      expect(CreateUserBody.safeParse({ ...valid, name: 'あ'.repeat(50) }).success).toBe(true);
      expect(messageOf({ ...valid, name: 'あ'.repeat(51) })).toBe('ユーザー名は 50 文字以内で入力してください');
    });
  });

  describe('メールアドレス', () => {
    it.each([['new'], ['new@']])('"%s" ならエラー', (email) => {
      expect(messageOf({ ...valid, email })).toBe('メールアドレスの形式が正しくありません');
    });

    it('空・送られていないときは「入力してください」', () => {
      expect(messageOf({ ...valid, email: '' })).toBe('メールアドレスを入力してください');
      expect(messageOf({ name: valid.name, password: valid.password })).toBe('メールアドレスを入力してください');
    });

    it('255 文字を超えたらエラー', () => {
      const email = `${'a'.repeat(247)}@test.com`;
      expect(email.length).toBe(256);
      expect(messageOf({ ...valid, email })).toBe('メールアドレスは 255 文字以内で入力してください');
    });
  });

  describe('パスワード', () => {
    it('8 文字なら通り、7 文字ならエラー', () => {
      expect(CreateUserBody.safeParse({ ...valid, password: '12345678' }).success).toBe(true);
      expect(messageOf({ ...valid, password: '1234567' })).toBe('パスワードは 8 文字以上で入力してください');
    });

    it('半角 72 文字（72 バイト）まで通り、73 文字ならエラー', () => {
      expect(CreateUserBody.safeParse({ ...valid, password: 'a'.repeat(72) }).success).toBe(true);
      expect(messageOf({ ...valid, password: 'a'.repeat(73) })).toBe(
        'パスワードは 72 バイト以内（半角なら 72 文字以内）で入力してください'
      );
    });

    it('全角は 1 文字 3 バイトなので、24 文字まで通り、25 文字ならエラー', () => {
      expect(CreateUserBody.safeParse({ ...valid, password: 'あ'.repeat(24) }).success).toBe(true);
      expect(CreateUserBody.safeParse({ ...valid, password: 'あ'.repeat(25) }).success).toBe(false);
    });
  });
});

describe('ユーザー名の変更の入力のバリデーション（UpdateProfileBody）', () => {
  const profile = { name: 'sample' };

  it('ユーザー名があれば通る。前後の空白は取り除く', () => {
    expect(UpdateProfileBody.parse({ name: '  sample  ' })).toEqual(profile);
  });

  it('id・メールアドレス・パスワードを送っても受け取らない（メールアドレスは変えない。パスワードは別の API で変える）', () => {
    expect(
      UpdateProfileBody.parse({ ...profile, id: 99, email: 'renamed@test.com', password: 'password123' })
    ).toEqual(profile);
  });

  it('ルールは登録と同じ（空の名前はエラー）', () => {
    expect(UpdateProfileBody.safeParse({ name: '  ' }).error?.issues[0]?.message).toBe('ユーザー名を入力してください');
  });
});

describe('パスワードの変更の入力のバリデーション（ChangePasswordBody）', () => {
  const input = { currentPassword: 'password', newPassword: 'newpassword123' };

  it('今のパスワードと新しいパスワードがあれば通る', () => {
    expect(ChangePasswordBody.parse(input)).toEqual(input);
  });

  it('今のパスワードは、登録のルール（8 文字以上）で確かめ直さない（照合するだけ）', () => {
    expect(ChangePasswordBody.safeParse({ ...input, currentPassword: 'short' }).success).toBe(true);
  });

  it('今のパスワードが空ならエラー', () => {
    expect(ChangePasswordBody.safeParse({ ...input, currentPassword: '' }).error?.issues[0]?.message).toBe(
      '今のパスワードを入力してください'
    );
  });

  it('新しいパスワードのルールは登録と同じ（8 文字以上・72 バイト以内）', () => {
    expect(ChangePasswordBody.safeParse({ ...input, newPassword: '1234567' }).error?.issues[0]?.message).toBe(
      'パスワードは 8 文字以上で入力してください'
    );
    expect(ChangePasswordBody.safeParse({ ...input, newPassword: 'a'.repeat(73) }).success).toBe(false);
  });
});
