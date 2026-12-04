import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

// zod に .openapi() を足してから使う。スキーマは 'zod' ではなく、このファイルの z を import する
extendZodWithOpenApi(z);

// 入力チェックのエラーメッセージを日本語にする（スキーマで個別に書いたメッセージが優先される）
z.config(z.locales.ja());

export { z };
