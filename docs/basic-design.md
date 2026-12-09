# 基本設計書

メモアプリ全体の設計を 1 本で見渡すための文書。ここには一覧と要点だけを書き、細かいところは各ドキュメント（最後の「関連ドキュメント」）に任せる。

## 1. 概要

| 項目 | 内容 |
|---|---|
| システム名 | メモアプリ（ログイン機能付きのメモ帳） |
| 目的 | ユーザーごとに、自分だけのメモを書いて整理できるようにする |
| 利用者 | 登録したユーザー（ユーザー同士でメモは共有しない） |
| 利用環境 | PC のブラウザ（Chrome などの最新版）。スマートフォンの幅には対応していない |
| 範囲 | ユーザー登録・ログイン、メモの一覧・追加・編集・削除、メモの整理（入れ子・並べ替え・セクション・検索）、本文のブロック・画像・YouTube の動画、設定 |

## 2. システム構成

| 層 | 技術 | 場所 | URL（ローカル） |
|---|---|---|---|
| フロントエンド | Next.js 15・React 19（TypeScript）、Tailwind CSS v4・shadcn/ui、BlockNote | `frontend/` | http://localhost:3000 |
| バックエンド（API） | Express 4（TypeScript）、zod、JWT | `backend/` | http://localhost:3001 |
| DB | PostgreSQL 12（Prisma 7 で操作） | `backend/prisma/` | localhost:5432 |
| 画像の置き場所 | Docker のボリューム（本番ならバケット） | `mavs-task-uploads` | — |
| 実行環境 | Docker Compose（開発）、GitHub Actions（CI） | `docker-compose.yml`、`.github/workflows/` | — |

- ブラウザは画面（Next.js）を読み、データは API（Express）を直接呼ぶ。ログインのトークンは API が httpOnly の Cookie で発行する
- API は「ルーター → サービス → DB」の層に分ける。入出力の形は zod のスキーマ 1 か所に書き、検証・型・API のドキュメントをそこから作る
- 図と処理の流れは [architecture.md](architecture.md)

## 3. 機能一覧

| 機能 ID | 機能 | 区分 | 画面 | 主な API |
|---|---|---|---|---|
| F-01 | ログイン・ログアウト | 必須 | SCR-01、SCR-03 | `POST /auth/signin`、`POST /auth/signout`、`GET /users/me` |
| F-02 | メモの一覧（自分のメモだけ）・削除 | 必須 | SCR-03 | `GET /articles`、`DELETE /articles/:id` |
| F-03 | メモの追加・編集（タイトル・本文。自動保存） | 必須 | SCR-03 | `POST /articles`、`PUT /articles/:id` |
| F-04 | ユーザー登録 | 任意 | SCR-02 | `POST /users` |
| F-05 | 設定（ユーザー名・パスワードの変更） | 追加 | SCR-04 | `PUT /users/me`、`PUT /users/me/password` |
| F-06 | ブロックのエディター・ページへのリンク | 追加 | SCR-03 | （F-03 と同じ。本文の JSON に入れる） |
| F-07 | メモの中のメモ・移動 | 追加 | SCR-03 | `POST /articles`（`parentId`）、`PUT /articles/:id/move` |
| F-08 | 並べ替え・ドラッグでの移動（階層・セクションをまたぐ。セクションの見出しも） | 追加 | SCR-03 | `PUT /articles/order`、`PUT /articles/:id/move`、`PUT /sections/order` |
| F-09 | セクション | 追加 | SCR-03 | `/sections` の API |
| F-10 | 検索 | 追加 | SCR-03 | （API を呼ばない。画面が持っている一覧から探す） |
| F-11 | 画像 | 追加 | SCR-03 | `POST /images`、`GET /images/:id` |
| F-12 | YouTube の動画のカード | 追加 | SCR-03 | `GET /youtube/videos/:videoId` |
| F-13 | API のドキュメント | 追加 | — | `GET /api-docs`（Swagger UI）、`GET /openapi.json` |
| F-14 | コメント（このメモへのコメント・選択箇所へのコメント） | 追加 | SCR-03 | `/articles/:id/comments` の API |

区分：必須・任意は課題の要件、追加は課題の「その他、アプリに必要だと思う機能」として足したもの。機能の説明は [README](../README.md#機能)。

## 4. 画面設計

| 画面 ID | 画面 | URL | ログイン |
|---|---|---|---|
| SCR-01 | サインイン | `/signin` | 不要 |
| SCR-02 | ユーザー登録 | `/signup` | 不要 |
| SCR-03 | メモ（サイドバー＋エディター） | `/memos`、`/memos/[id]` | 必要 |
| SCR-04 | 設定 | `/settings` | 必要 |

- 画面遷移図・共通の動き（ログインが切れたとき・エラーの表示）・各画面の仕様書は [screens/](screens/README.md)
- メモは 1 画面（左にサイドバー、右にエディター）で、画面を切り替えずに追加・編集・削除ができる。保存ボタンはなく、入力が 0.8 秒止まると保存する

## 5. API 設計

### 共通の決まり

| 項目 | 内容 |
|---|---|
| 形式 | JSON（画像の送受信だけはバイト列そのもの） |
| 認証 | Cookie の `token`（JWT）。ログインが必要な API は、ないか不正・期限切れなら 401 |
| エラーの形 | `{ message, issues? }`（`issues` は入力チェックで、どの項目が何で違うか） |
| ステータス | 200・201（作成）、400（入力が違う）、401（未ログイン）、404（ない・他人のもの）、409（重複・一覧が古い）、413（大きすぎる）、500、502（YouTube から取れない） |
| 他人のデータ | 他人のもの・ないものは、どちらも 404（あるかどうかを知らせない） |
| ドキュメント | zod のスキーマから OpenAPI を作る（[api/openapi.json](api/openapi.json)、Swagger UI は http://localhost:3001/api-docs ） |

### 一覧

| メソッド | パス | 内容 | 認証 |
|---|---|---|---|
| POST | `/auth/signin` | サインインする（Cookie を発行） | |
| POST | `/auth/signout` | サインアウトする（Cookie を消す） | |
| POST | `/users` | ユーザーを登録する（そのままログイン） | |
| GET | `/users/me` | ログイン中のユーザーを取得する | ○ |
| PUT | `/users/me` | ユーザー名を変える | ○ |
| PUT | `/users/me/password` | パスワードを変える | ○ |
| GET | `/articles` | 自分のメモの一覧 | ○ |
| POST | `/articles` | メモを作る | ○ |
| GET | `/articles/:id` | 自分のメモを 1 件取得する | ○ |
| PUT | `/articles/:id` | 自分のメモを更新する | ○ |
| DELETE | `/articles/:id` | 自分のメモを削除する（中のメモも） | ○ |
| PUT | `/articles/order` | 同じ親の中で並べ替える | ○ |
| PUT | `/articles/:id/move` | 別のメモの中・セクションへ移動する | ○ |
| GET | `/articles/:id/comments` | 自分のメモのコメントの一覧 | ○ |
| POST | `/articles/:id/comments` | 自分のメモにコメントする（`threadId` を渡すと選択箇所へのコメント） | ○ |
| PUT | `/articles/:id/comments/:commentId` | 自分のコメントを書き直す | ○ |
| DELETE | `/articles/:id/comments/:commentId` | 自分のコメントを削除する | ○ |
| GET | `/sections` | 自分のセクションの一覧 | ○ |
| POST | `/sections` | セクションを作る | ○ |
| PUT | `/sections/:id` | セクションの名前を変える | ○ |
| PUT | `/sections/order` | セクションを並べ替える | ○ |
| DELETE | `/sections/:id` | セクションを削除する（中のメモも） | ○ |
| POST | `/images` | 画像を上げる | ○ |
| GET | `/images/:id` | 画像を取得する（上げた本人だけ） | ○ |
| GET | `/youtube/videos/:videoId` | YouTube の動画の情報を取得する | ○ |

## 6. データ設計

| テーブル | 内容 |
|---|---|
| `users` | ユーザー |
| `articles` | メモ（親のメモ・セクションを持てる） |
| `sections` | サイドバーのセクション |
| `images` | 本文に貼った画像の情報（中身のバイト列は DB に入れない） |
| `comments` | メモへのコメント（`thread_id` が空ならこのメモへのコメント、UUID なら選択箇所へのコメント） |

- `users` 以外のテーブル（`articles`・`sections`・`images`・`comments`）は `author_id` で持ち主（コメントは書いた人）を持ち、サービスは必ず持ち主で絞り込む。メモの親・セクションの外部キーは `author_id` との組にして、他人のデータを指す行を DB も作らせない
- ER 図とテーブル・列の説明は [er.md](er.md)（`schema.prisma` から作る）

## 7. 非機能

| 分類 | 内容 |
|---|---|
| セキュリティ（認証） | パスワードは bcrypt のハッシュで保存する。トークン（JWT）は httpOnly・SameSite=Lax の Cookie に入れ、画面の JavaScript から読めないようにする。有効期限は 1 時間で、操作するたびに延びる |
| セキュリティ（認可） | 他人のメモ・セクション・画像は読めず、書けず、消せない（サービスで絞り込む。メモの親・セクションは、DB の複合の外部キーでも守る） |
| セキュリティ（入力） | 入力は zod で検証し、スキーマにない項目は捨てる。画像は中身の先頭のバイトで種類を確かめる（PNG・JPEG・GIF・WebP、5MB まで。SVG は不可） |
| セキュリティ（外部への通信） | サーバーが取りに行くのは YouTube の決まった 2 か所だけ（SSRF を防ぐ）。動画は ▶ を押すまでブラウザが YouTube と通信しない |
| セキュリティ（その他） | CORS は画面の 1 つのオリジンだけ。helmet で HTTP ヘッダーを付ける。署名の鍵は `.env` に置き、コミットしない |
| 性能 | 一覧は 1 回で全件を取り、検索・開くときは取り直さない。自動保存は入力が止まってから送る。一覧の順・絞り込みに使う列にインデックスを付ける |
| 運用 | `docker compose up` で、マイグレーション・テストユーザーの投入まで自動で行う。使われていない画像は API の起動のたびに消す |
| 保守 | TypeScript（`as` を使わない）、ESLint、テスト（単体・API・E2E）、CI（Lint・型チェック・テスト・ビルド、API と ER 図のドキュメントがコードと一致しているか） |

テストの観点は [test-design.md](test-design.md)、今後の案は [improvements.md](improvements.md)（現行からのブラッシュアップ案）。

## 8. 関連ドキュメント

| ドキュメント | 内容 |
|---|---|
| [README](../README.md) | 概要・機能・動かし方 |
| [architecture.md](architecture.md) | 構成図・ログインの流れ・バックエンドの層 |
| [screens/](screens/README.md) | 画面一覧・画面遷移図・各画面の仕様書 |
| [api/openapi.json](api/openapi.json) | API 仕様（OpenAPI） |
| [er.md](er.md) | ER 図・テーブル定義 |
| [decisions-summary.md](decisions-summary.md) | 技術選定の要点（簡易版） |
| [decisions.md](decisions.md) | 技術選定の理由（詳しい版） |
| [test-design.md](test-design.md) | テスト設計書（観点。ケースの一覧は [test-cases.md](test-cases.md)） |
| [testing.md](testing.md) | テスト方針 |
| [improvements.md](improvements.md) | 現行からのブラッシュアップ案 |
