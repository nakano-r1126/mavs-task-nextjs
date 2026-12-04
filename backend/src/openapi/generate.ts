import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import '../routes/index.js';
import { buildOpenApiDocument } from './document.js';

// OpenAPI の JSON を docs/api/openapi.json に書き出す（npm run openapi）
// フロントの型の生成と、HTML ドキュメントの元になる
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs/api/openapi.json');

await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(buildOpenApiDocument(), null, 2)}\n`);
console.log(`OpenAPI を書き出しました：${output}`);
