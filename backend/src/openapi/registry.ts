import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';

// API の定義を集める場所。createApiRouter で作ったルートは、ここに自動で登録される
export const registry = new OpenAPIRegistry();

// ルーターごとの説明（OpenAPI の tag）
export type ApiTag = {
  name: string;
  description: string;
};

export const tags: ApiTag[] = [];

// 認証が必要な API の説明。トークンは httpOnly の Cookie で受け取る
export const securitySchemeName = 'token';
registry.registerComponent('securitySchemes', securitySchemeName, {
  type: 'apiKey',
  in: 'cookie',
  name: 'token',
  description:
    '`POST /auth/signin` で発行される httpOnly の Cookie。ブラウザが自動で付けて送る（フロントは `credentials: \'include\'` で呼ぶ）。ログインが必要な API を呼ぶたびに、期限を延ばして発行し直す',
});
