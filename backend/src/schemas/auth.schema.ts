import { z } from '../openapi/zod.js';
import { User, emailError } from './user.schema.js';

// POST /auth/signin の入力
export const SigninBody = z
  .object({
    email: z.email({ error: emailError }).openapi({ example: 'sample@test.com' }),
    password: z.string('パスワードを入力してください').min(1, 'パスワードを入力してください').openapi({ example: 'password' }),
  })
  .openapi('SigninBody');

// POST /auth/signin の出力（ログインしたユーザー）
// トークンは本文には入れず、httpOnly の Cookie で返す（本文に入れると JavaScript から読めてしまうため）
export const SigninResponse = User.openapi('SigninResponse');

// POST /auth/signout の出力
export const SignoutResponse = z
  .object({
    message: z.string().openapi({ example: 'サインアウトしました' }),
  })
  .openapi('SignoutResponse');
