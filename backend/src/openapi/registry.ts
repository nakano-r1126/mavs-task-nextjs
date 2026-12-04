import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';

// API の定義を集める場所。createApiRouter で作ったルートは、ここに自動で登録される
export const registry = new OpenAPIRegistry();

// ルーターごとの説明（OpenAPI の tag）
export type ApiTag = {
  name: string;
  description: string;
};

export const tags: ApiTag[] = [];

// 認証が必要な API の説明。Authorization ヘッダーにトークンをそのまま入れる
export const securitySchemeName = 'token';
registry.registerComponent('securitySchemes', securitySchemeName, {
  type: 'apiKey',
  in: 'header',
  name: 'Authorization',
  description: '`POST /auth/signin` で受け取ったトークンを、そのまま入れる（`Bearer ` は付けない）',
});
