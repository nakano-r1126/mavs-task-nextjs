import { z } from '../openapi/zod.js';

// エラー時のレスポンス（すべての API で共通）
export const ErrorResponse = z
  .object({
    message: z.string().openapi({ example: '入力内容が正しくありません' }),
    issues: z
      .array(
        z.object({
          path: z.string().openapi({ example: 'body.email' }),
          message: z.string().openapi({ example: 'メールアドレスの形式が正しくありません' }),
        })
      )
      .optional()
      .openapi({ description: '入力チェックで見つかった問題（400 のときだけ）' }),
  })
  .openapi('ErrorResponse');
