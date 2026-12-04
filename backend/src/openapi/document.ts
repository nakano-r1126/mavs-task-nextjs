import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { registry, tags } from './registry.js';

/**
 * 登録された API の定義から、OpenAPI のドキュメント（JSON）を作る
 * routes/index.ts を import したあと（すべての route() が登録されたあと）に呼ぶ
 */
export const buildOpenApiDocument = () =>
  new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'メモ帳アプリ API',
      version: '1.0.0',
      description: 'ログイン機能付きメモ帳アプリのバックエンド API。このドキュメントは zod のスキーマから自動生成している',
    },
    servers: [{ url: 'http://localhost:3001', description: 'ローカル開発' }],
    tags: [...tags].sort((a, b) => a.name.localeCompare(b.name)),
  });
