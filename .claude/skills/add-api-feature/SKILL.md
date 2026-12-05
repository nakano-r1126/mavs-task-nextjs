---
name: add-api-feature
description: このリポジトリに API と画面を追加する手順（DB のスキーマ → API のスキーマ → サービス → ルーター → フロント）。メモの一覧・作成・編集・削除、ユーザー登録など、新しいエンドポイントや画面を作るときに使う。
---

# API と画面の追加手順

このリポジトリの層構造（CLAUDE.md の「構成」）に合わせて、下から順に作る。
各層を作り終えるたびに、何をなぜそう書いたかをユーザーに説明する（発表で本人が説明するため）。
生の SQL は書かない（Prisma の書き方で対処する。どうしても必要なときは理由を PR に書く）。

backend は TypeScript（ESM）。import のパスは `.ts` ではなく **`.js` で書く**（`'../../db/prisma.js'`。NodeNext の決まり）。

## 1. DB のスキーマ（`backend/prisma/schema.prisma`）

テーブルや列を変えないなら飛ばす。

- テーブルの定義は `schema.prisma` だけに書く（DB のテーブルと TypeScript の型は、ここから作られる）
- モデル名はコードの慣習（`User`、`authorId`）、DB の名前は snake_case（`users`、`author_id`）。`@@map("テーブル名")`・`@map("列名")` で対応させる
- 関連は `@relation` で書く（例：`author User @relation(fields: [authorId], references: [id], onDelete: Cascade)`）
- よく絞り込む・並べ替える列には `@@index` を付ける（PostgreSQL は外部キーにインデックスを自動で作らない）
- スキーマを変えたら、`cd backend && npm run db:migrate -- --name <変更内容>` でマイグレーション（`prisma/migrations/`）を作る。ホストから実行するので `backend/.env` の `DATABASE_URL`（localhost）が使われる。マイグレーションのファイルもコミットする
- テストデータが要るなら `prisma/seed.ts` に upsert で足す（何度実行しても同じ状態になるように）

## 2. API のスキーマ（`backend/src/schemas/<機能>.schema.ts`）

API の入出力を zod で書く。入力チェック・型・OpenAPI のドキュメントは、すべてここから作られる。

- zod は `'zod'` ではなく `'../openapi/zod.js'` の `z` を import する
- 名前は `<動詞><リソース><Params|Query|Body|Response>`（例：`ArticleParams`、`ListArticlesQuery`、`CreateArticleBody`、`ArticleResponse`）。`.openapi('名前')` を付けると OpenAPI の部品になる
- 基準のスキーマ（例：`Article`）を 1 つ作り、そこから派生させる
  - 入力：`Article.pick({ title: true, content: true })` のように、受け取る項目を明示する（`id` や `authorId` をクライアントに決めさせない）
  - 出力：基準そのものか `omit`。パスワードなど、返してはいけない項目は入れない
- 項目ごとに日本語のメッセージを付けたいときは `z.string('タイトルを入力してください').min(1, 'タイトルを入力してください')` のように書く（書かなければ zod の日本語メッセージになる）
- URL の数字（`/:id`）は文字列で届くので、`z.coerce.number().int().positive()` で数値にする
- 例（`.openapi({ example })`）を付けると、Swagger UI で試すときに便利

## 3. サービス（`backend/src/services/<機能>/<機能>Service.ts`）

- クラスで書き、`export default` する（既存の `UserService` と同じ形）。引数と返り値に型を付ける
- DB は `import prisma from '../../db/prisma.js'` 経由で使う（`prisma.article.findMany(...)` のように、モデル名の先頭を小文字にして呼ぶ）。型は `import type { Prisma } from '../../generated/prisma/client.js'` から取る
- **ログインユーザーのデータだけを扱う**：トークンのユーザー ID（`jwtPayload.userId`）を使い、`where: { authorId }` で必ず絞り込む（1 件の取得・更新・削除も `where: { id, authorId }`）。作成するときも `authorId` はトークンから入れ、クライアントに決めさせない（例：`ArticleService`）
- 対象が見つからないとき、**他人のデータのときも** `error.exceptions.ts` の `NotFoundException` を投げて 404 にする（403 にすると「その ID が存在する」ことが分かってしまうため）
- サービスは try/catch しない。投げた例外は、共通のエラー処理（`middleware/errorHandler.ts`）がステータス付きのレスポンスにする

## 4. ルーター（`backend/src/routes/<機能>/<機能>.router.ts`）

`createApiRouter` の `route()` で書く。型注釈・`as`・try/catch は書かない（`handle()` が引き受ける）。

```ts
const { router, route } = createApiRouter({
  basePath: '/articles',
  tag: { name: 'articles', description: 'メモ（ログイン中のユーザーのメモだけを扱う）' },
});

route(
  {
    method: 'put',
    path: '/:id',
    summary: 'メモを更新する',
    auth: true,
    request: { params: ArticleParams, body: UpdateArticleBody },
    response: ArticleResponse,
    errors: [404],
  },
  async ({ params, body }, { jwtPayload }) => articleService.update(jwtPayload, params.id, body)
);

export default router;
```

- HTTP メソッドは REST に合わせる：一覧 `GET /articles`、1件 `GET /articles/:id`、作成 `POST /articles`（`status: 201`）、更新 `PUT /articles/:id`、削除 `DELETE /articles/:id`
- `auth: true` にすると `authenticate` を通る。ユーザーはハンドラーの第 2 引数の `jwtPayload`（`{ userId }`）で分かる
- `errors` には、400・401・500 以外で起こりうるステータス（404・409 など）を書く。ドキュメントに載る
- 新しいルーターは `routes/index.ts` に登録する

## 5. OpenAPI とフロントの型を更新する

```bash
cd backend && npm run openapi        # docs/api/openapi.json を更新
cd ../frontend && npm run api:types  # src/app/types/api.d.ts を更新
```

- 2 つともコミットする。CI は、コードと一致しているかを確認する（更新し忘れると CI が落ちる）
- http://localhost:3001/api-docs の Swagger UI で、追加した API が載っていること、「Try it out」で動くことを確認する

## 6. フロント（`frontend/src/app/`）

- 画面は `(default)/<画面名>/page.tsx`。`(default)/layout.tsx` 配下に置くと Header と LoginContext が使える
- 部品は `components/<名前>/index.tsx` + `<名前>.module.css`
- API の型は手で書かず、`types/api.d.ts` の `components["schemas"]["ArticleResponse"]` などを使う
- API は `lib/api.ts` の `apiFetch("/articles")` で呼ぶ（`credentials: "include"` で Cookie のトークンが付く。フロントはトークンを持たない）
- `response.ok` を確認してから中身を使う。エラーの本文は `{ message, issues? }`
- フォームは `react-hook-form` を使う（`LoginForm` と同じ）
- 未ログインのときはサインイン画面に誘導する。401 が返ったら（1 時間操作しないと期限切れ）ログアウト扱いにする。ページを開いたときの確認（`/users/me`）が終わるまでは、`LoginContext` の `checking` が true なので判断しない

## 7. 確認

- `cd backend && npm run lint && npm run typecheck`、`cd frontend && npm run lint` が通ることを確認する（CI でも同じチェックが走る）
- `docker compose up` で動かし、ブラウザで一通り操作して確認する
- API だけを確かめるときは curl を使う：
  ```bash
  # サインインして Cookie をファイルに保存し、以降はそれを付けて呼ぶ
  curl -s -c cookies.txt -X POST localhost:3001/auth/signin -H 'Content-Type: application/json' -d '{"email":"sample@test.com","password":"password"}'
  curl -s -b cookies.txt localhost:3001/articles
  ```
- 他人のメモを ID 指定で取得・更新・削除すると 404 になることも確認する

## 8. 仕上げ

- 画面を足したら `docs/screens/` の画面仕様書も更新する
- CLAUDE.md の要件チェックボックス・既知の問題・進捗を更新する
- コミットは機能単位で分ける
