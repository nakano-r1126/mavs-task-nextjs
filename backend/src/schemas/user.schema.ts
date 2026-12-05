import { z } from '../openapi/zod.js';

// ユーザーの基準のスキーマ（パスワードは入れない）。入力と出力は、ここから派生させる
export const User = z
  .object({
    id: z.number().int().openapi({ example: 1 }),
    name: z.string().openapi({ example: 'sample' }),
    email: z.email().openapi({ example: 'sample@test.com' }),
  })
  .openapi('User');

// GET /users/me の出力
export const UserResponse = User.openapi('UserResponse');

// bcrypt は先頭の 72 バイトしか使わない（それより後ろが違っても同じパスワードとみなされる）ので、72 バイトまでにする
const PASSWORD_MAX_BYTES = 72;

// POST /users（ユーザー登録）の入力。id はクライアントに決めさせない
// 基準の User から受け取る項目を選び、登録のときだけのルール（文字数）とパスワードを足す
export const CreateUserBody = User.pick({ name: true, email: true })
  .extend({
    name: z
      .string('ユーザー名を入力してください')
      .trim()
      .min(1, 'ユーザー名を入力してください')
      .max(50, 'ユーザー名は 50 文字以内で入力してください')
      .openapi({ example: 'sample' }),
    // DB の列が VARCHAR(255) なので、255 文字まで
    email: z
      .email('メールアドレスの形式が正しくありません')
      .max(255, 'メールアドレスは 255 文字以内で入力してください')
      .openapi({ example: 'new@test.com' }),
    password: z
      .string('パスワードを入力してください')
      .min(8, 'パスワードは 8 文字以上で入力してください')
      .refine(
        (password) => new TextEncoder().encode(password).length <= PASSWORD_MAX_BYTES,
        'パスワードは 72 バイト以内（半角なら 72 文字以内）で入力してください'
      )
      .openapi({ example: 'password123' }),
  })
  .openapi('CreateUserBody');

// POST /users の出力（登録したユーザー。パスワードは返さない）
export const CreateUserResponse = User.openapi('CreateUserResponse');

// サービスで使う型（スキーマから作る。手で書かない）
export type UserData = z.input<typeof UserResponse>;
export type CreateUserInput = z.output<typeof CreateUserBody>;
