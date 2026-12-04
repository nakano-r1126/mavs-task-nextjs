import { z } from '../openapi/zod.js';

// POST /auth/signin の入力
export const SigninBody = z
  .object({
    email: z.email('メールアドレスの形式が正しくありません').openapi({ example: 'sample@test.com' }),
    password: z.string('パスワードを入力してください').min(1, 'パスワードを入力してください').openapi({ example: 'password' }),
  })
  .openapi('SigninBody');

// POST /auth/signin の出力
export const SigninResponse = z
  .object({
    email: z.email().openapi({ example: 'sample@test.com' }),
    token: z.string().openapi({ description: '認証が必要な API の Authorization ヘッダーに入れるトークン（有効期限 10 分）' }),
  })
  .openapi('SigninResponse');
