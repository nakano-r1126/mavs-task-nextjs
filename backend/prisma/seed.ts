import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import AuthService from '../src/services/auth/AuthService.js';

// 初期データ（テストユーザー）を入れる。何度実行しても同じ状態になるよう upsert で書く
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL が設定されていません');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const authService = new AuthService();

const main = async () => {
  await prisma.user.upsert({
    where: { email: 'sample@test.com' },
    update: {},
    create: {
      name: 'sample',
      email: 'sample@test.com',
      password: authService.hashSha256('password'),
    },
  });
  console.log('seed: テストユーザー sample@test.com を用意しました');
};

try {
  await main();
} finally {
  await prisma.$disconnect();
}
