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

// サービスで使う型（スキーマから作る。手で書かない）
export type UserData = z.input<typeof UserResponse>;
