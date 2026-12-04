/**
 * backend/.env を用意する（npm run env:setup。Docker の起動時にも実行される）
 * - .env がなければ、.env.example をコピーして作る
 * - JWT_SECRET がない・短すぎるときは、ランダムな値を作って書き込む
 * - JWT_SECRET がすでにあれば変えない（変えると、発行済みのトークンが使えなくなるため）
 * 何度実行しても同じ状態になる。作った値は画面に出さない
 */
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'dotenv';

const envPath = fileURLToPath(new URL('../.env', import.meta.url));
const examplePath = fileURLToPath(new URL('../.env.example', import.meta.url));

if (!existsSync(envPath)) {
  copyFileSync(examplePath, envPath);
  console.log('.env を .env.example から作りました');
}

const content = readFileSync(envPath, 'utf8');
const current = parse(content).JWT_SECRET ?? '';

if (current.length >= 32) {
  console.log('JWT_SECRET は設定済みです');
} else {
  // 32 バイトの乱数を 16 進数にした 64 文字
  const line = `JWT_SECRET=${randomBytes(32).toString('hex')}`;
  const pattern = /^JWT_SECRET=.*$/m;
  // JWT_SECRET の行があれば置き換え、なければ末尾に足す
  const next = pattern.test(content) ? content.replace(pattern, line) : `${content.replace(/\n?$/, '\n')}${line}\n`;
  writeFileSync(envPath, next);
  console.log('JWT_SECRET を作って .env に書き込みました');
}
