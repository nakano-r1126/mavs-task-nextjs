import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma CLI（generate・migrate・seed）の設定
// DATABASE_URL は Docker では docker-compose.yml、ホストでは backend/.env から読む
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
