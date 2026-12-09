import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import AuthService from '../src/services/auth/AuthService.js';
import { createDemoMemos } from './demoMemos.js';

// 初期データ（テストユーザー）を入れる。何度実行しても同じ状態になるよう upsert で書く
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL が設定されていません');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const authService = new AuthService();

// テストユーザー。other は「他人のメモを読み書き・削除できないこと」を確かめるために使う
const users = [
  { name: 'sample', email: 'sample@test.com' },
  { name: 'other', email: 'other@test.com' },
];

const main = async () => {
  for (const { name, email } of users) {
    // パスワードは bcrypt のハッシュにする。すでにいるテストユーザーも、パスワードを 'password' のハッシュに置き換える
    // （前の SHA-256 のハッシュのままだとサインインできないため。DB を作り直さなくても直るようにする）
    const password = await authService.hashPassword('password');
    await prisma.user.upsert({
      where: { email },
      update: { password },
      create: { name, email, password },
    });
    console.log(`seed: テストユーザー ${email} を用意しました`);
  }

  // other のメモを 1 件用意する（sample から見えない・触れないことを確かめるため）。メモが 1 件もないときだけ作る
  const other = await prisma.user.findUniqueOrThrow({ where: { email: 'other@test.com' } });
  if ((await prisma.article.count({ where: { authorId: other.id } })) === 0) {
    await prisma.article.create({
      data: {
        title: 'other のメモ',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'sample からは見えないはずのメモ', styles: {} }] }],
        authorId: other.id,
      },
    });
    console.log('seed: other@test.com のメモを 1 件用意しました');
  }

  // sample に見本のメモを入れる（発表・お試し用）。メモもセクションも 1 件もないときだけ
  // （一度入れたあとは、消したり書き換えたりしても、起動のたびに戻さない）
  const sample = await prisma.user.findUniqueOrThrow({ where: { email: 'sample@test.com' } });
  const sampleHasData =
    (await prisma.article.count({ where: { authorId: sample.id } })) > 0 ||
    (await prisma.section.count({ where: { authorId: sample.id } })) > 0;
  if (!sampleHasData) {
    const count = await createDemoMemos(prisma, sample.id);
    console.log(`seed: sample@test.com に見本のメモを ${count} 件用意しました`);
  }
};

try {
  await main();
} finally {
  await prisma.$disconnect();
}
