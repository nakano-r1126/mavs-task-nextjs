---
name: add-api-feature
description: このリポジトリに API と画面を追加する手順（モデル → サービス → ルーター → フロント）。メモの一覧・作成・編集・削除、ユーザー登録など、新しいエンドポイントや画面を作るときに使う。
---

# API と画面の追加手順

このリポジトリの層構造（CLAUDE.md の「構成」）に合わせて、下から順に作る。
各層を作り終えるたびに、何をなぜそう書いたかをユーザーに説明する（発表で本人が説明するため）。

> **今後この手順は変わる**：計画では ORM を Sequelize → **Prisma**、入力チェックを **zod**（OpenAPI も zod から生成）に移す予定。以下の「モデル」と「入力チェック」は移行前の書き方。
> 移行前にメモ API などを作り始める場合は、Sequelize と zod のどちらで書くか、先にユーザーに確認する（移行後に書き直しになるため）。移行の PR では、このスキルも書き換える。
> 生の SQL は書かない（Prisma の書き方で対処する。どうしても必要なときは理由を PR に書く）。

## 1. モデル（`backend/src/models/`）

backend は TypeScript（ESM）。import のパスは `.ts` ではなく **`.js` で書く**（`'../../models/index.js'`。NodeNext の決まり）。

- 既存のテーブルなら、型が `postgres/initdb/init.sql` と合っているか確認する
- モデルは `users.ts` と同じ形（`class Xxx extends Model<InferAttributes<Xxx>, ...>` に `declare` で列を書き、`createModel(sequelize)` で `init`）
- テーブルを足すときは `init.sql` も更新し、`models/index.ts` の `models` に追加する
- 関連は `associate` に書く（例：`Articles.belongsTo(models.Users, { foreignKey: 'author_id' })`）

## 2. サービス（`backend/src/services/<機能>/<機能>Service.ts`）

- クラスで書き、`export default` する（既存の `UserService` と同じ形）。引数と返り値に型を付ける
- DB は `import db from '../../models/index.js'` 経由で使う
- **ログインユーザーのデータだけを扱う**：JWT には email しかないので、`UserService.searchUser('', '', email)` などでユーザー ID を取得し、`where: { author_id }` で必ず絞り込む
- 対象が見つからないとき、**他人のデータのときも** `error.exceptions.ts` の `NotFoundException` を投げて 404 にする（403 にすると「その ID が存在する」ことが分かってしまうため）
- 注意：ベースには、これらの例外を 404 / 400 などに変換する**共通のエラー処理ミドルウェアがまだない**（今は投げると 500 になる）。最初の API を作るときに、`index.ts` の最後に `app.use((err, req, res, next) => ...)` で例外の種類からステータスを決める処理を足し、`HttpException` にステータスを持たせる
- 返り値は必要な項目だけを取り出して、型（`UserData` のようなもの）に整形する

## 3. ルーター（`backend/src/routes/<機能>/<機能>.router.ts`）

- サービスは `new XxxService()` でインスタンス化して使う
- `req.body` は `as XxxRequest` で型を付ける（`auth.router.ts` の `SigninRequest` と同じ）
- HTTP メソッドは REST に合わせる：一覧 `GET /articles`、1件 `GET /articles/:id`、作成 `POST /articles`、更新 `PUT /articles/:id`、削除 `DELETE /articles/:id`
- ログインが必要なものには `authenticate` ミドルウェアを付ける。ユーザーは `req.jwtPayload.email` で分かる
- 入力チェックは `services/ValidationsService.ts` の `isEmpty` か `express-validator` を使い、不正なら 400
- ステータス：成功 200 / 作成 201 / 入力不正 400 / 未認証 401 / 見つからない・他人のデータ 404 / その他 500
- 新しいルーターは `routes/index.ts` に登録する

## 4. フロント（`frontend/src/app/`）

- 画面は `(default)/<画面名>/page.tsx`。`(default)/layout.tsx` 配下に置くと Header と LoginContext が使える
- 部品は `components/<名前>/index.tsx` + `<名前>.module.css`
- 型は `types/<機能>/` に置く
- API は `` fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/articles`, { headers: { Authorization: loginData.token } }) ``。トークンに `Bearer ` は付けない
- フォームは `react-hook-form` を使う（`LoginForm` と同じ）
- 未ログインのときはサインイン画面に誘導する。401 が返ったら（期限は 10 分）ログアウト扱いにする

## 5. 確認

- `cd backend && npm run lint && npm run typecheck` が通ることを確認する（CI でも同じチェックが走る）
- `docker compose up` で動かし、ブラウザで一通り操作して確認する
- API だけを確かめるときは curl を使う：
  ```bash
  TOKEN=$(curl -s -X POST localhost:3001/auth/signin -H 'Content-Type: application/json' -d '{"email":"sample@test.com","password":"password"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
  curl -s localhost:3001/articles -H "Authorization: $TOKEN"
  ```
- 他人のメモを ID 指定で更新・削除できないことも確認する

## 6. 仕上げ

- 画面を足したら `docs/screens/` の画面仕様書も更新する
- CLAUDE.md の要件チェックボックス・既知の問題・進捗を更新する
- コミットは機能単位で分ける
