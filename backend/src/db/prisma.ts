import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

// アプリ全体で 1 つだけ使う Prisma クライアント（接続プールを共有するため）
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL が設定されていません');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

export default prisma;
