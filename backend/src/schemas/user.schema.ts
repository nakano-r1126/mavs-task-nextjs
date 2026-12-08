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

// 項目ごとのルール（ユーザー登録と、設定ページでの変更で同じルールにする）
const nameField = z
  .string('ユーザー名を入力してください')
  .trim()
  .min(1, 'ユーザー名を入力してください')
  .max(50, 'ユーザー名は 50 文字以内で入力してください');

// メールアドレスのエラーの文言。空（と、送られていない）ときは「入力してください」、それ以外は「形式が正しくありません」
// （登録とサインインで同じにする。画面の文言も同じ：frontend の lib/userRules.ts・LoginForm）
export const emailError = (issue: { input?: unknown }) =>
  issue.input === undefined || issue.input === ''
    ? 'メールアドレスを入力してください'
    : 'メールアドレスの形式が正しくありません';

// DB の列が VARCHAR(255) なので、255 文字まで
const emailField = z.email({ error: emailError }).max(255, 'メールアドレスは 255 文字以内で入力してください');

const passwordField = z
  .string('パスワードを入力してください')
  .min(8, 'パスワードは 8 文字以上で入力してください')
  .refine(
    (password) => new TextEncoder().encode(password).length <= PASSWORD_MAX_BYTES,
    'パスワードは 72 バイト以内（半角なら 72 文字以内）で入力してください'
  );

// POST /users（ユーザー登録）の入力。id はクライアントに決めさせない
// 基準の User から受け取る項目を選び、登録のときだけのルール（文字数）とパスワードを足す
export const CreateUserBody = User.pick({ name: true, email: true })
  .extend({
    name: nameField.openapi({ example: 'sample' }),
    email: emailField.openapi({ example: 'new@test.com' }),
    password: passwordField.openapi({ example: 'password123' }),
  })
  .openapi('CreateUserBody');

// POST /users の出力（登録したユーザー。パスワードは返さない）
export const CreateUserResponse = User.openapi('CreateUserResponse');

// PUT /users/me（ユーザー名の変更）の入力。ルールは登録と同じ
// メールアドレスはサインインに使う ID なので、設定ページでは変えない（受け取るのはユーザー名だけ）
export const UpdateProfileBody = User.pick({ name: true })
  .extend({
    name: nameField.openapi({ example: 'sample' }),
  })
  .openapi('UpdateProfileBody');

// PUT /users/me/password（パスワードの変更）の入力
// 今のパスワードも送ってもらう（ログインしたまま席を離れたときなどに、ほかの人が勝手に変えられないように）
export const ChangePasswordBody = z
  .object({
    // 今のパスワードは、登録したときのルールで確かめ直さない（照合するだけ）
    currentPassword: z
      .string('今のパスワードを入力してください')
      .min(1, '今のパスワードを入力してください')
      .openapi({ example: 'password' }),
    newPassword: passwordField.openapi({ example: 'newpassword123' }),
  })
  .openapi('ChangePasswordBody');

// サービスで使う型（スキーマから作る。手で書かない）
export type UserData = z.input<typeof UserResponse>;
export type CreateUserInput = z.output<typeof CreateUserBody>;
export type UpdateProfileInput = z.output<typeof UpdateProfileBody>;
export type ChangePasswordInput = z.output<typeof ChangePasswordBody>;
