---
name: add-api-feature
description: このリポジトリに API と画面を追加する手順（モデル → サービス → ルーター → フロント）。メモの一覧・作成・編集・削除、ユーザー登録など、新しいエンドポイントや画面を作るときに使う。
---

# API と画面の追加手順

このリポジトリの層構造（CLAUDE.md の「構成」）に合わせて、下から順に作る。
各層を作り終えるたびに、何をなぜそう書いたかをユーザーに説明する（発表で本人が説明するため）。

## 1. モデル（`backend/src/models/`）

- 既存のテーブルなら、型が `postgres/initdb/init.sql` と合っているか確認する（例：`articles.content` は TEXT、`author_id` は INTEGER）
- テーブルを足すときは `init.sql` も更新し、`models/index.js` に `db['Xxx'] = Xxx(sequelize, Sequelize.DataTypes)` を追加する
- 関連は `associate` に書く（例：`articles.belongsTo(models.Users, { foreignKey: 'author_id' })`）

## 2. サービス（`backend/src/services/<機能>/<機能>Service.js`）

- クラスで書き、`export default` する（既存の `UserService` と同じ形）
- DB は `import db from '../../models/index.js'` 経由で使う
- **ログインユーザーのデータだけを扱う**：JWT には email しかないので、`UserService.searchUser('', '', email)` などでユーザー ID を取得し、`where: { author_id }` で必ず絞り込む
- 更新・削除で対象が見つからない、または他人のデータのときは `error.exceptions.js` の `NotFoundException` / `ForbiddenException` を投げる
- 返り値は `dataValues` から必要な項目だけを取り出して整形する（既存コードと同じ）

## 3. ルーター（`backend/src/routes/<機能>/<機能>.router.js`）

- サービスは **`new XxxService()` でインスタンス化して**使う（ベースの articles.router.js はここが間違っている）
- HTTP メソッドは REST に合わせる：一覧 `GET /articles`、1件 `GET /articles/:id`、作成 `POST /articles`、更新 `PUT /articles/:id`、削除 `DELETE /articles/:id`
- ログインが必要なものには `authenticate` ミドルウェアを付ける。ユーザーは `req.jwtPayload.email` で分かる
- 入力チェックは `services/ValidationsService.js` の `isEmpty` か `express-validator` を使い、不正なら 400
- ステータス：成功 200 / 作成 201 / 入力不正 400 / 未認証 401 / 権限なし 403 / 見つからない 404 / その他 500
- 新しいルーターは `routes/index.js` に登録する

## 4. フロント（`frontend/src/app/`）

- 画面は `(default)/<画面名>/page.tsx`。`(default)/layout.tsx` 配下に置くと Header と LoginContext が使える
- 部品は `components/<名前>/index.tsx` + `<名前>.module.css`
- 型は `types/<機能>/` に置く
- API は `` fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/articles`, { headers: { Authorization: loginData.token } }) ``。トークンに `Bearer ` は付けない
- フォームは `react-hook-form` を使う（`LoginForm` と同じ）
- 未ログインのときはサインイン画面に誘導する。401 が返ったら（期限は 10 分）ログアウト扱いにする

## 5. 確認

- `docker compose up` で動かし、ブラウザで一通り操作して確認する
- API だけを確かめるときは curl を使う：
  ```bash
  TOKEN=$(curl -s -X POST localhost:3001/auth/signin -H 'Content-Type: application/json' -d '{"email":"sample@test.com","password":"password"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
  curl -s localhost:3001/articles -H "Authorization: $TOKEN"
  ```
- 他人のメモを ID 指定で更新・削除できないことも確認する

## 6. 仕上げ

- 画面を足したら `docs/` の画面仕様書も更新する
- CLAUDE.md の要件チェックボックス・既知の問題・進捗を更新する
- コミットは機能単位で分ける
