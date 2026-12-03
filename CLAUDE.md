# CLAUDE.md

採用選考の実技課題（1日課題）用リポジトリ。Next.js + Express.js で**ログイン機能付きのメモ帳アプリ**を作る。
ベースは `mavericks-inc/mavs-task-nextjs` のフォーク。複数のPCで作業するので、作業状況はこのファイルの「進捗」に残すこと。

## 課題の要件

### 必須
- [x] ログイン（メールアドレス・パスワード）… ベースで実装済み
- [ ] メモ一覧：ログイン中のユーザーのメモだけを表示する。削除ボタンで一覧から削除できる
- [ ] メモの追加・編集：入力項目はタイトルと本文

### 任意
- [ ] ユーザー登録（ユーザー名・メールアドレス・パスワード）
- [ ] その他、アプリに必要と思う機能（フレームワーク移行や AI を使った開発環境なども自由）

### 提出物
- 各画面の仕様書（形式は自由）→ `docs/screens/` に置く
- GitHub リポジトリ（このフォーク。**公開リポジトリ**）
- その他、開発に必要だと思うもの（README、API 一覧、ER 図など）

### 発表
最終日に、アプリを動かしながら説明する。難しかったところ・工夫したところも話す。
そのため、AI が書いたコードも、変更内容と設計の意図をユーザーに説明すること。

## 構成

```
frontend/   Next.js 14 (App Router, TypeScript, react-hook-form)  → http://localhost:3000
backend/    Express 4 + Sequelize 6 (TypeScript, ESM)             → http://localhost:3001
            開発時は nodemon + tsx で src/index.ts を直接実行。npm run build で dist/ に出力
postgres/   initdb/init.sql（初回起動時にテーブル作成とテストデータ投入）
pgadmin4    http://localhost（root@test.com / root）
```

### バックエンドの層（この順で処理が流れる）
| 層 | 場所 | 役割 |
|---|---|---|
| ルーター | `backend/src/routes/<機能>/<機能>.router.ts` | 入口。HTTP ステータス、レスポンス、エラー処理。サービスを呼ぶ |
| サービス | `backend/src/services/<機能>/<機能>Service.ts` | ビジネスロジック。DB の CRUD |
| モデル | `backend/src/models/<テーブル>.ts` | Sequelize のテーブル定義。`models/index.ts` で `db.Users` / `db.Articles` として登録 |

ルーターは `backend/src/routes/index.ts` でまとめて登録する（`/auth`、`/users`、`/articles`）。
import のパスは `.js` で書く（NodeNext の決まり。`.ts` ファイルが読まれる）。`req.jwtPayload` の型は `src/types/express.d.ts`。

### DB（`postgres/initdb/init.sql`）
- `users`：id, name, email (UNIQUE), password（ソルトなし SHA-256）, created_at, updated_at
- `articles`：id, title, content (TEXT), author_id (→ users.id, ON DELETE CASCADE), created_at, updated_at
- **メモは `articles` テーブルに保存する**（API も `/articles`）

### 認証の流れ
1. `POST /auth/signin` に `{ email, password }` を送る → `{ email, token }` が返る（失敗時は `{}` が status 200 で返る）
2. フロントは `LoginContext`（`frontend/src/app/contexts/login.tsx`）にトークンを保存する
3. 認証が必要な API は、`Authorization` ヘッダーに**トークンをそのまま**入れる（`Bearer ` は付けない）。`middleware/authenticate.ts` が検証し、`req.jwtPayload` に `{ email }` を入れる（トークンがない・不正なら 401）
4. JWT の中身は **email だけ**（ユーザー ID は入っていない）。有効期限は 10 分（`config/jwt-config.ts`）

## 開発コマンド

```bash
mise install                      # Node 24.2.0（mise.toml）
cd frontend && npm install && cp .env.example .env
cd ../backend && npm install
cd .. && docker compose up --build  # 全サービス起動（Docker Desktop を先に起動）
```

- backend のチェック：`cd backend` で `npm run lint`（ESLint）、`npm run typecheck`、`npm run build`
- frontend のチェック：`cd frontend` で `npm run lint`、`npm run typecheck`、`npm run build`（`next build` は dev サーバーと同じ `.next` を上書きするので、Docker で動かしている最中に実行しない）
- CI：`.github/workflows/ci.yml`。PR と main への push で、上のチェックを GitHub Actions が自動で実行する。PR を出す前に、ローカルでも同じチェックを通しておく
- テストユーザー：`sample@test.com` / `password`
- DB を初期化し直すとき：`docker compose down -v` のあと `docker compose up --build`（`init.sql` は DB が空のときだけ実行される）
- frontend と backend はボリュームマウントされていて、変更はホットリロードされる（Windows でも動くよう、どちらも `CHOKIDAR_USEPOLLING=true` でポーリング）
- backend にパッケージを足したら、API の `node_modules` ボリュームを作り直す（手順は `/setup-dev-env` の「よくあるトラブル」）
- Windows 固有の注意（WSL 2、PATH、管理者権限）は `/setup-dev-env` の「Windows の注意」
- コンテナ内の Node も 24.2.0（`Dockerfile.dev`）。ホスト側は mise で同じ 24.2.0 にそろえる
- Node のバージョンを変えたときは、`node_modules` のボリューム（`mavs-task-nextjs_mavs-task-front-molules` / `-api-molules`）を消してから `docker compose up --build` する（古い `node_modules` が残るため）

## ベースコードの既知の問題（直したら一覧から消す）

- `routes/articles/articles.router.ts`：`/createArticle` が GET になっていて、中身も空（メモ API の実装で REST の形に作り直す）
- `routes/users/users.router.ts`：ユーザー登録が GET の空の枠（パスワードが URL に乗るので POST /users にする）
- ログイン状態が React の Context にしかないため、ページを再読み込みするとログアウトする
- パスワードがソルトなしの SHA-256（bcrypt にすると改善になる）
- サインイン失敗時も status 200 で `{}` を返す（401 にすると分かりやすい）
- JWT の secret がコードに直書き

## 守ること

- **公開リポジトリ**なので、秘密情報をコミットしない（課題ページの内容、API キー、`.env` など）。ローカル開発用の DB パスワードやテストユーザーは元から公開されているので問題ない
- 既存のコードスタイルに合わせる（バックエンドは TypeScript + ESM でコメントは日本語、フロントはタブインデントの TSX + CSS Modules）
- 使わない引数や変数は消す。`_` で始まる名前にして残す書き方はしない（ESLint でも例外にしていない）
- `as` で型を言い張らない（入力は zod で検証して型を付ける）
- backend の TypeScript は 5.9 系に固定（TypeScript 7 は typescript-eslint が未対応のため）
- 新しい API は「モデル → サービス → ルーター → フロント」の順に足す（手順は `/add-api-feature` スキル）
- 他のユーザーのメモを読み書き・削除できないよう、サービスでは必ず `author_id` で絞り込む
- 機能ごとにブランチを切り、コミットを細かく分ける（レビューしやすくするため）

## ブランチと PR の流れ

作業の過程を GitHub で見えるようにするため、main に直接コミットしない。

1. main からブランチを切る（例：`feature/memo-list`、`chore/typescript`、`docs/xxx`）
2. ブランチで修正してコミットする
3. ブランチを GitHub に push する（`git push -u origin <ブランチ名>`）
4. GitHub で PR を作る（ブランチ → main）
5. GitHub の画面で PR をマージする
6. ローカルの main を `git pull` で最新にする

- **PR の送り先（base repository）は必ず `nakano-r1126/mavs-task-nextjs`**。フォーク元の `mavericks-inc/mavs-task-nextjs` には絶対に PR を作らない（GitHub はフォーク元を初期値にするので、Create pull request を押す前に毎回確認する）
- PR は `https://github.com/nakano-r1126/mavs-task-nextjs/compare/main...<ブランチ名>` から作ると、最初から自分のリポジトリ宛てになる
- 「〇 commits ahead of mavericks-inc…」のリンクや「Contribute」ボタンはフォーク元宛ての PR の入口なので使わない
- PR の本文やコミットメッセージに、フォーク元の人やチームへの `@` メンション、フォーク元の Issue・PR 番号を書かない（相手に通知が届くため）
- PR の本文は `.github/pull_request_template.md` の「何をしたか／なぜそうしたか／確認したこと」を埋める
- コミットと push は、ユーザーの指示があるときだけ行う

## 進捗

作業を区切るたびに更新する（別のPCで続きから始めるため）。

- 2026-12-02：フォークして clone。ベースコードを読み、この CLAUDE.md とスキルを作成。機能の実装はまだ
- 2026-12-03：計画を作成。コンテナの Node を 24.2.0 にそろえ、ブランチと PR の流れをルール化。Windows PC にも開発環境を構築（WSL 2・Docker Desktop・mise）。backend を TypeScript 化（`chore/backend-typescript` の PR）。今後の方針：ORM は Prisma、API の入出力は zod（`schemas/` に置き、OpenAPI と HTML ドキュメントを生成）、生の SQL は書かない。CI（GitHub Actions：Lint・型チェック・ビルド）を追加（`chore/ci`、未コミット）。次は Prisma
