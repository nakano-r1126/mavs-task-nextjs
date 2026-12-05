import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // テストは DB にも .env にも頼らない。読み込み時に必要な環境変数は、テスト用のダミーを入れる
    // DATABASE_URL は Prisma クライアントを作るのに要るだけで、接続はしない（API テストではサービスをモックにする）
    env: {
      JWT_SECRET: 'test-secret-only-for-unit-tests-0123456789',
      TOKEN_EXPIRES_IN: '3600',
      FRONTEND_ORIGIN: 'http://localhost:3000',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/not-used',
    },
  },
});
