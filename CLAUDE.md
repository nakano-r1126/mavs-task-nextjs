# CLAUDE.md

採用選考の実技課題（1日課題）用リポジトリ。Next.js + Express.js で**ログイン機能付きのメモ帳アプリ**を作る。
ベースは `mavericks-inc/mavs-task-nextjs` のフォーク。発表当日は別の PC で動かすので、どの PC からでも続きから始められるよう、作業状況はこのファイルの「進捗」に残すこと。

## 課題の要件

### 必須
- [x] ログイン（メールアドレス・パスワード）… ベースで実装済み
- [x] メモ一覧：ログイン中のユーザーのメモだけを表示する。削除ボタンで一覧から削除できる … 画面は `/memos`（サイドバー）
- [x] メモの追加・編集：入力項目はタイトルと本文 … 画面は `/memos/[id]`（自動保存）

### 任意
- [x] ユーザー登録（ユーザー名・メールアドレス・パスワード）… `POST /users`、画面は `/signup`
- [x] その他、アプリに必要と思う機能（フレームワーク移行や AI を使った開発環境なども自由）… 課題に書かれているのはこの 2 つだけ。以下は「その他」として足したもの
  - 設定（ユーザー名・パスワードの変更。メールアドレスは表示だけ）… `PUT /users/me`・`PUT /users/me/password`、画面は `/settings`（サイドバーのユーザーのメニューから）
  - ブロックのエディター・ページへのリンク・画像・YouTube の動画・メモの中のメモ・並べ替え・セクション・検索・API のドキュメント（README の「追加した機能」）
  - 開発の環境：Prisma への移行、zod と OpenAPI、テスト（vitest・supertest・Playwright）、CI、Claude Code のスキル

### 提出物
- 各画面の仕様書（形式は自由）→ `docs/screens/` に置く。一般的な画面仕様書の形（番号付きの画面イメージ → 画面項目（No.・I/O・必須・文字数）→ イベント）にそろえ、画面イメージは `cd e2e && npm run screenshots` で撮る（`docs/screens/images/`）
- GitHub リポジトリ（このフォーク。**公開リポジトリ**）
- その他、開発に必要だと思うもの → README（概要・機能・動かし方・課題の構成との対応）、`docs/basic-design.md`（基本設計書。全体の一覧と要点。機能・画面・API を足したら一覧も直す）、`docs/architecture.md`（構成図）、`docs/er.md`（ER 図・テーブル定義。`schema.prisma` から `npm run docs:er` で作る。手で直さない）、`docs/api/openapi.json`（API 仕様）、`docs/test-design.md`（テスト設計書。機能ごとの観点と、どのテストで確かめるか。テストを足したら観点表も直す）、`docs/test-cases.md`（テストケースの一覧。`npm run pdf` がテストのコードから作る。手で直さない）、`docs/testing.md`（テスト方針）、`docs/decisions-summary.md`（技術選定の要点。簡易版）、`docs/decisions.md`（技術選定の理由）、`docs/improvements.md`（現行からのブラッシュアップ案）。納品物として、これらを PDF にしたものを `deliverables/` に置く（`cd e2e && npm run pdf`。元の Markdown は残す。ドキュメントを直したら作り直してコミットする）。図は Mermaid で書く（GitHub がそのまま図にする）。機能を足したら README の機能の表と、ER 図・改善点も直す

### 発表
最終日に、アプリを動かしながら説明する。難しかったところ・工夫したところも話す。
そのため、AI が書いたコードも、変更内容と設計の意図をユーザーに説明すること。

## 構成

```
frontend/   Next.js 15 + React 19 (App Router, TypeScript, react-hook-form, Tailwind CSS v4 + shadcn/ui)  → http://localhost:3000
backend/    Express 4 + Prisma 7 (TypeScript, ESM)                → http://localhost:3001
            開発時は nodemon + tsx で src/index.ts を直接実行。npm run build で dist/ に出力
            起動時に Prisma のマイグレーションと seed（テストユーザー）を自動で流す
postgres    PostgreSQL 12（テーブルは Prisma のマイグレーションで作る）
pgadmin4    http://localhost（root@test.com / root）
docs/api/   openapi.json（zod から生成した API 仕様。コミットする）
e2e/        E2E テスト（Playwright 1.65.2。frontend・backend とは別の package.json。ホストで実行し、Docker で動かしているアプリにつなぐ）
```

- API ドキュメント：Swagger UI は http://localhost:3001/api-docs 、JSON は http://localhost:3001/openapi.json 。静的な HTML は `cd backend && npm run docs:api` で `docs/api/index.html` に作る（コミットする。API の入出力を変えて `npm run openapi` したら、これも作り直す。表示に使う Redoc の本体も HTML に埋め込む（`--inlineBundle`）ので、ネットにつながっていなくても開ける）

### バックエンドの層（この順で処理が流れる）
| 層 | 場所 | 役割 |
|---|---|---|
| API のスキーマ | `backend/src/schemas/<機能>.schema.ts` | API の入出力の定義（zod）。入力チェック、型、OpenAPI のドキュメントはここから作る |
| ルーター | `backend/src/routes/<機能>/<機能>.router.ts` | 入口。`createApiRouter` の `route()` で、URL・スキーマ・ハンドラーを書く。サービスを呼ぶ |
| サービス | `backend/src/services/<機能>/<機能>Service.ts` | ビジネスロジック。DB の CRUD。見つからないときなどは例外（`error.exceptions.ts`）を投げる |
| DB のスキーマ | `backend/prisma/schema.prisma` | テーブル定義（Prisma）。マイグレーションと型はここから生成する。サービスは `src/db/prisma.ts` の `prisma` で DB を使う |

ルーターは `backend/src/routes/index.ts` でまとめて登録する（`/auth`、`/users`、`/articles`、`/sections`、`/youtube`、`/images`。コメントは `/articles` の下（`/articles/:id/comments`）で、メモのルーターより先に登録する）。

#### ルーターの書き方（`routes/apiRouter.ts`）
- `createApiRouter({ basePath, tag })` でルーターを作り、`route({ method, path, summary, request, response, ... }, handler)` で API を足す。1 つの定義から、Express のルートと OpenAPI の定義の両方が登録される（コードとドキュメントがずれない）
- `route()` のほかの項目：`status`（成功のステータス。作成は 201）、`errors`（400・401・500 以外で起こりうるステータス。ドキュメントに載る）、`tokenCookie`（Cookie を発行する `'set'`・消す `'clear'` をドキュメントに載せる）、`rawBody`（本文を JSON ではなくバイト列（Buffer）で受け取る。`authenticate` のあとで読むので、ログインしていない人の大きな本文は読まない）、`file`（JSON ではなくファイルそのものを返す。ハンドラーは `{ contentType, data }` を返す）
- `route()` の中の `handle()` が、入力の検証（だめなら 400）、型付け、レスポンスのスキーマでの parse（スキーマにない項目を落とす）、例外の受け渡しを引き受ける。**ルーターには型注釈も `as` も try/catch も書かない**
- `auth: true` で `authenticate` を通す（ハンドラーの第 2 引数の `jwtPayload` にユーザーが入る）
- 例外は `middleware/errorHandler.ts` がまとめてレスポンスにする：`HttpException` の子（400・401・404・409 など）はそのステータス、JSON として読めない本文は 400、本文が上限より大きければ 413、想定外のエラーは 500（中身は外に出さない）。どのルートにも一致しなければ 404。エラーの形は `{ message, issues? }`（`schemas/common.schema.ts` の `ErrorResponse`）
- 入力チェックのエラーメッセージは日本語（`z.config(z.locales.ja())`）。項目ごとに分かりやすい文にしたいときはスキーマに書く

#### API のスキーマ（zod）の決まり
- zod は `'zod'` ではなく `src/openapi/zod.ts` の `z` を import する（`.openapi()` を使うため）
- 名前は `<動詞><リソース><Params|Query|Body|Response>`（例：`CreateArticleBody`、`ArticleResponse`）。`.openapi('名前')` で同じ名前を付けると、OpenAPI の部品（components）になる
- 基準のスキーマ（例：`Article`）から派生させる。入力は `pick` で受け取る項目を明示し、出力は基準そのものか `omit`
- DB の型（Prisma）と API の型は分ける。パスワードなど、返してはいけない項目はレスポンスのスキーマに入れない
import のパスは `.js` で書く（NodeNext の決まり。`.ts` ファイルが読まれる）。`req.jwtPayload` の型は `src/types/express.d.ts`。

### DB（`backend/prisma/schema.prisma`）
- `users`（モデル `User`）：id, name, email (UNIQUE), password（bcrypt のハッシュ。`AuthService.hashPassword` / `verifyPassword`）, created_at, updated_at
- `articles`（モデル `Article`）：id, title, content (JSONB。BlockNote のブロックの配列。API も配列でやり取りする（`ArticleContent`）。前にマークダウンで保存したメモは JSON の文字列で入っていて、画面はマークダウンとして読む), position（サイドバーの並び順。同じ親の中で、小さいほど上）, parent_id（親のメモ。空なら一番上の階層。(parent_id, author_id) → articles(id, author_id), ON DELETE CASCADE）, section_id（サイドバーのセクション。一番上の階層のメモにだけ入れ、中のメモはいつも空で親についていく。空なら「メモ」。(section_id, author_id) → sections(id, author_id), ON DELETE CASCADE）。親・セクションの外部キーは author_id との組（複合の外部キー）なので、持ち主の違う親・セクションを指すデータは DB が拒否する（サービスの確かめに加えた 2 段目の守り。articles・sections に UNIQUE (id, author_id)）, author_id (→ users.id, ON DELETE CASCADE), created_at, updated_at。インデックス (author_id, position, created_at DESC)・(parent_id)・(section_id)
- `sections`（モデル `Section`）：id, name, position（並び順。小さいほど上。新しいセクションは一番下）, author_id (→ users.id, ON DELETE CASCADE), created_at, updated_at。インデックス (author_id, position)。サイドバーの一番上の「メモ」は行を持たない決まった置き場所（`section_id` が空のメモ）
  - API：一覧 `GET /sections`（`{ items: [...] }`）、作成 `POST /sections`（201）、名前の変更 `PUT /sections/:id`、並べ替え `PUT /sections/order`（自分のセクションの ID を上から順にすべて。一致しなければ 409）、削除 `DELETE /sections/:id`（中のメモも消える）。どれも認証が必要。`SectionService` も `authorId` で絞り込み、他人のものは 404
- `images`（モデル `Image`）：id (UUID。置き場所のファイルの名前にも使う), mime_type（中身の先頭のバイトから決めた種類）, size, author_id (→ users.id, ON DELETE CASCADE), created_at。画像の中身は DB に入れず、置き場所（`storage/imageStorage.ts`。ローカルは `UPLOAD_DIR`＝Docker のボリューム `mavs-task-uploads` の `/usr/src/uploads`）に置く。メモではなくユーザーにひもづけ、本文の JSON の画像のブロック（`memoImage`）に ID だけを書く。使われていない画像（どの本文にも ID がなく、上げてから `IMAGE_CLEANUP_GRACE_SECONDS`（初期値 1 日）たったもの。「使われなくなってから」で測るのは改善点）と DB に行がないファイルは、API の起動のたびに消す（`ImageService.cleanupUnused`、`src/index.ts`）
  - API：上げる `POST /images`（本文は画像のバイト列そのもの。PNG・JPEG・GIF・WebP、5MB まで。超えたら 413）、見る `GET /images/:id`（画像そのものを返す。持ち主だけ、他人の画像は 404）。どちらも認証が必要。`route()` の `rawBody`（バイト列で受け取る）と `file`（ファイルを返す）を使う
- `comments`（モデル `Comment`）：id, article_id (→ articles.id, ON DELETE CASCADE), author_id（書いた人。→ users.id, ON DELETE CASCADE。メモの持ち主とは別の列で持ち、共有を足せる形にしている）, thread_id（UUID。空なら「このメモへのコメント」、入っていれば「選択箇所へのコメント」で、同じ値が同じ箇所への返信）, body (VARCHAR(2000)), created_at, updated_at。インデックス (article_id, created_at)。選択箇所は、本文の文字の書式 `commentThread`（値は thread_id）で覚える（BlockNote 標準のコメント機能の印は保存用の JSON に入らないため、自作。理由は `docs/decisions.md`）
  - API：一覧 `GET /articles/:id/comments`（`{ items: [...] }`。書いた順。書いた人は `author: { id, name }`）、作成 `POST /articles/:id/comments`（201。`{ body, threadId? }`）、書き直し `PUT /articles/:id/comments/:commentId`、削除 `DELETE /articles/:id/comments/:commentId`。どれも認証が必要。今はメモの持ち主だけ（個人利用）。認可は `CommentService.findCommentableArticle` の 1 か所。他人のメモ・自分のでないコメントは 404
  - 画面：本文の下は `components/Comments/MemoComments`、吹き出しは `CommentPopover`（本文のエディターの外に描く）、データは `hooks/useMemoComments.ts`（本文の下と吹き出しで共有）、本文の印は `MemoContentEditor/commentThread.ts`、本文に残っている印の集め方は `lib/commentThreads.ts`
- YouTube の動画のカード：`GET /youtube/videos/:videoId`（認証が必要。DB は使わない）。サーバーが決まった 2 か所（`www.youtube.com/oembed` と `i.ytimg.com`）だけへ、ID から組み立てた URL で取りに行き、`{ videoId, title, author, thumbnail }`（サムネイルは data: URL か null）を返す。ID の形が違えば 400、ない・非公開の動画は 404、YouTube から取れなければ 502。1 時間覚えておく。取りに行く先は `YoutubeService.test.ts`（`fetch` のモック）で確かめる（SSRF を防ぐため。理由は `docs/decisions.md`）
- **メモは `articles` テーブルに保存する**（API も `/articles`）
  - API：一覧 `GET /articles`（`{ items: [...] }` で返す。並び順（position）の順で、同じなら作成日時の新しい順。更新日時の順だと自動保存のたびに並びが動くため）、1 件 `GET /articles/:id`、作成 `POST /articles`（201。タイトルは空でもよい。「新しいメモ」を押した瞬間に作るため。`parentId` を渡すとそのメモの中に作る。`sectionId` を渡すと、そのセクションの一番上の階層に作る）、更新 `PUT /articles/:id`（タイトルと本文を置き換え）、削除 `DELETE /articles/:id`（消したメモを返す。中のメモも消える）、並べ替え `PUT /articles/order`（ある親（`parentId`。null なら `sectionId` のセクションの一番上の階層）の中の自分のメモの ID を上から順にすべて送る。一致しなければ 409 で何も変えない。更新日時は変えない）、移動 `PUT /articles/:id/move`（`{ parentId, sectionId, index }`。別の親（またはセクションの一番上の階層）の中の index 番目へ。自分自身・自分の中のメモへは 400、他人のメモ・ないメモは 404）。どれも認証が必要。新しいメモは同じ親の中の一番上（並び順の最小値 − 1）に置く
  - 一覧は階層に関係なく全部を返し、画面が `parentId` で木の形に組み立てる（`lib/memoTree.ts`）
  - `ArticleService` は `authorId`（トークンのユーザー ID）で絞り込む。他人のメモ・存在しないメモは、どちらも 404
- コードでは `User` / `authorId` のように呼び、DB の名前（`users` / `author_id`）は `@@map` / `@map` で対応させる
- マイグレーションは `backend/prisma/migrations/`、テストユーザーは `backend/prisma/seed.ts`
- Prisma クライアントは `backend/src/generated/prisma`（git には入れない。`npm install` と起動時に生成される）

### 認証の流れ
1. `POST /auth/signin` に `{ email, password }` を送る → トークンが **httpOnly の Cookie**（名前 `token`）で発行され、本文はユーザー `{ id, name, email }`（本文にトークンは入れない）。メールアドレスかパスワードが違えば 401、入力の形式が違えば 400（どちらも `{ message }`）。照合は `UserService.authenticate`（email で 1 人を探してから bcrypt で照合。見つからないときもダミーのハッシュで照合して、返事の速さで登録済みかが分からないようにする）
   - ユーザー登録 `POST /users`（201）でも、同じくトークンを Cookie で発行し、そのままログインした状態にする。メールアドレスが登録済みなら 409（DB の UNIQUE 制約の違反 P2002 を `ConflictException` に変える）
   - 設定：`PUT /users/me`（名前だけ。メールアドレスはサインインに使う ID なので変えない）、`PUT /users/me/password`（今のパスワードが違えば **400**。401 にすると画面がサインインへ移ってしまうため）。どちらもトークンのユーザー本人だけを変える。入力のルールは登録と同じ（backend は `user.schema.ts` の項目ごとのルール、frontend は `lib/userRules.ts` を共有）
2. フロントはトークンを持たない（読めない）。`LoginContext`（`frontend/src/app/contexts/login.tsx`）にはユーザーだけを入れる。API は `lib/api.ts` の `apiFetch()` で呼ぶ（`credentials: 'include'` でブラウザが Cookie を付ける）。画面からは `hooks/useApi.ts` の `useApi()` を使う（401 なら画面のログイン情報を消すだけ）。サインイン画面へ移すのは、ログインが必要な画面の `hooks/useRequireLogin.ts` の 1 か所だけ（期限切れなら `?expired=1` を付ける）。画面で自分で移動を書かない
3. ページを開いたとき（再読み込み・URL を直接開く・新しいタブ）だけ、`GET /users/me` でログインしているかを確かめる。確認中は `checking` が true
4. 認証が必要な API は `middleware/authenticate.ts` が Cookie のトークンを検証し、`req.jwtPayload` に `{ userId }` を入れる（ない・不正・期限切れなら 401）。有効なら、期限を延ばしたトークンを Cookie で発行し直す（スライディング。操作している間はログインが続く）
5. `POST /auth/signout` で Cookie を消す（ログインしていなくても呼べる）。ルーターで Cookie を扱うときは、ハンドラーの第 2 引数の `tokenCookie.set(userId)` / `tokenCookie.clear()` を使う（Cookie の名前と設定は `config/cookie-config.ts` と `tokenCookie.ts` にだけ書く）
6. JWT の中身は、標準の `sub` に入れた**ユーザー ID だけ**（email は変わりうるうえ、トークンの中身は誰でも読めるので入れない）。アルゴリズムは HS256（`config/jwt-config.ts`）。有効期限は `TOKEN_EXPIRES_IN`（秒、初期値 3600）で、Cookie の期限も同じ値から作る。期限切れの動きを確かめるときは `backend/.env` で 60 などにする
7. CORS は `FRONTEND_ORIGIN`（初期値 `http://localhost:3000`）＋ `credentials: true`（`config/cors-config.ts`）。Cookie 付きのリクエストでは `*` が使えないため
8. 署名の鍵（`JWT_SECRET`）は `backend/.env` に置く（コミットしない）。`npm run env:setup` が、なければランダムな 64 文字を作って書き込む（Docker の起動時にも自動で実行される）。32 文字未満・未設定なら backend は起動しない

## 開発コマンド

```bash
mise install                      # Node 24.2.0（mise.toml）
cd frontend && npm install && cp .env.example .env
cd ../backend && npm install && npm run env:setup  # .env を作り、JWT_SECRET を自動で入れる
cd .. && docker compose up --build  # 全サービス起動（Docker Desktop を先に起動）
```

- backend のチェック：`cd backend` で `npm run lint`（ESLint）、`npm run typecheck`、`npm test`（vitest。単体テストと API テスト）、`npm run build`
- テストの方針（テストピラミッド。種類ごとに確かめることを分け、同じことをくり返さない）
  - **単体テスト**：ルールの細部。`AuthService`（トークンの発行・検証）と、zod のスキーマ（入力のバリデーション：境界値・空白・文言）、画像の置き場所（`storage/imageStorage.ts`。一時フォルダに本物のファイルを書く）
  - **API テスト**（supertest）：HTTP の動き。`createApp()`（`src/app.ts`）にリクエストを送り、ルート → `handle()` → スキーマ → 認証 → Cookie のつながり、ステータス、本文の形を確かめる。サービスは `vi.mock` でモックにする（DB は使わない）。バリデーションは代表の 1 つだけ（細部は単体テスト）
  - **E2E**（Playwright、`e2e/`）：画面と DB を含む全体。他人のメモに触れないことも、本物の DB で確かめる（ローカルで実行。CI では動かさない）。テストのたびに新しいユーザーを API で登録して使い、sample などのデータを書き換えない。画面の流れを見るテスト以外は、準備を API で行う
  - 層ごと（ルーター・サービス）にモックで確かめるテストは書かない（層が薄く、モックの動きを確かめるだけになるため）
  - **例外**：他人のメモを読み書き・削除できないこと（セキュリティのルール）は CI でも守りたいので、`ArticleService` と `SectionService`（セクションを消すと中のメモも消えるため）、`UserService` のパスワードの変更（今のパスワードを確かめること）だけは Prisma をモックにした単体テストを書く（`ArticleService.test.ts`・`SectionService.test.ts`・`UserService.test.ts`）。条件に `authorId`（トークンのユーザー）が入っているか、自分のメモでなければ `update` / `delete` を呼ばないかを確かめる。同じ理由で、`ImageService`（他人の画像を読めないこと・画像の種類の確かめ・使われていない画像の掃除。Prisma と置き場所をモック）と `YoutubeService`（決まった 2 か所にしか取りに行かないこと＝SSRF を防ぐ。`fetch` をモック）も単体テストを書く
- テストは `src/**/*.test.ts`（対象の隣に置く）、テスト用の部品は `src/test/`。DB も `.env` も使わない（必要な環境変数は `vitest.config.ts` でテスト用の値を入れる）。`npm run build` の `dist/` には出さない（`tsconfig.build.json`）
- E2E：`docker compose up` でアプリを起動してから、`cd e2e && npm install && npm run install:browser`（初めてだけ）→ `npm test`（`npm run report` で結果を HTML で開く。`playwright-report/`・`test-results/` は git に入れない）。画面仕様書の画面イメージは `npm run screenshots`（`e2e/screenshots/`。テストとは別の設定 `playwright.screenshots.config.ts`）
- frontend のチェック：`cd frontend` で `npm run lint`、`npm run typecheck`、`npm run build`（`next build` は dev サーバーと同じ `.next` を上書きするので、Docker で動かしている最中に実行しない。CI では型チェックを `next build` の中で行う）
- CI：`.github/workflows/ci.yml`。PR と main への push で、上のチェックを GitHub Actions が自動で実行する。PR を出す前に、ローカルでも同じチェックを通しておく
- API の入出力（`schemas/`）や `route()` を変えたら：`cd backend && npm run docs:api`（`docs/api/openapi.json` と HTML の `docs/api/index.html` を更新し、HTML を納品物の `deliverables/html/` にもコピーする）→ `cd ../frontend && npm run api:types`（フロントの型 `src/app/types/api.d.ts` を更新）。どちらもコミットする。CI は、この 2 つがコードと一致しているかを確認する
- フロントで API の型が要るときは、`src/app/types/api.d.ts` の `components["schemas"]["名前"]` を使う（手で型を書かない）
- テストユーザー：`sample@test.com` / `password`。他人のメモを触れないことの確認用に `other@test.com` / `password`（メモが 1 件ある）。sample には見本のメモ（`prisma/demoMemos.ts`。セクション 3 つ・入れ子・いろいろなブロック・ページへのリンク・コメントで 21 件。コメントは「今日のやること」と「12/8 定例」に、このメモへのコメントと選択箇所へのコメント（返信つき）がある）を入れる。sample にメモもセクションも 1 件もないとき（新しい DB）だけ入れ、一度入れたあとは起動のたびに戻さない。入れ直したいときは DB を初期化する
- DB を初期化し直すとき：`docker compose down -v` のあと `docker compose up --build`（起動時にマイグレーションと seed が流れる）
- スキーマを変えたとき：テーブル・列の説明は `schema.prisma` の `///` コメントに書き、`cd backend && npm run docs:er` で `docs/er.md` を作り直してコミットする（CI が一致を確かめる。起動の `prisma generate` は `--generator client` だけを動かすので、Docker に `prisma-markdown` が入っていなくても止まらない）。マイグレーションは `cd backend && npm run db:migrate -- --name <変更内容>`（ホストから実行。`backend/.env` の `DATABASE_URL` で localhost の DB につなぐ）
- Prisma は 7.10.1 に固定（npm の `latest` タグが 8 系の RC 版を指しているので、`@latest` で入れない）
- 画像の置き場所のボリューム（`mavs-task-uploads`）を足したので、取り込んだあとは一度 `docker compose up --build` で起動する（ボリュームと、node ユーザーが書けるフォルダが作られる）
- frontend と backend はボリュームマウントされていて、変更はホットリロードされる（Windows でも動くよう、どちらも `CHOKIDAR_USEPOLLING=true` でポーリング。frontend は Next.js が Watchpack で監視するので `WATCHPACK_POLLING=true` も必要で、ないと新しく足したページが 404 になる）
- backend にパッケージを足したら、API の `node_modules` ボリュームを作り直す（手順は `/setup-dev-env` の「よくあるトラブル」）
- Windows 固有の注意（WSL 2、PATH、管理者権限）は `/setup-dev-env` の「Windows の注意」
- コンテナ内の Node も 24.2.0（`Dockerfile.dev`）。ホスト側は mise で同じ 24.2.0 にそろえる
- Node のバージョンを変えたときは、`node_modules` のボリューム（`mavs-task-nextjs_mavs-task-front-molules` / `-api-molules`）を消してから `docker compose up --build` する（古い `node_modules` が残るため）

## ベースコードの既知の問題（直したら一覧から消す）

- （今はなし。ユーザー登録の追加、パスワードの bcrypt 化、サインインの照合の仕方は `feat/signup` で直した）

## 守ること

- **公開リポジトリ**なので、秘密情報をコミットしない（課題ページの内容、API キー、`.env` など）。ローカル開発用の DB パスワードやテストユーザーは元から公開されているので問題ない
- 既存のコードスタイルに合わせる（バックエンドは TypeScript + ESM でコメントは日本語、フロントはタブインデントの TSX + Tailwind CSS。CSS Modules は使わない）
- フロントの画面の部品は shadcn/ui（`frontend/src/components/ui/`）を使う。足すときは `cd frontend && npx shadcn@latest add <部品>`。React 19 なので、shadcn/ui の部品はそのまま使える（`Button`・`Input`・`AlertDialogOverlay` は React 18 だったときに `React.forwardRef` に直したもので、React 19 でもそのまま動く）
- フロントの構成：メモの画面は `app/(default)/memos/layout.tsx`（サイドバー＋エディター）。メモとセクションの一覧は `contexts/memos.tsx` で共有し（並べ替えは先に画面を変えてから保存し、失敗したら戻す）、セクションの見出しは `components/SectionHeading`、サイドバーの木は `components/SidebarTree`（サイドバー全体を 1 つの dnd-kit の DndContext にし、見出しと見えているメモの行を 1 列にして扱う。メモは上下で場所、左右で深さを選び、階層・セクションをまたいで動かせる。同じ親の中なら `PUT /articles/order`、またぐなら `PUT /articles/:id/move`。セクションの見出しもドラッグで並べ替える。計算は `lib/sidebarTree.ts`。キーボードでは Space を押したまま ↑↓ で運べる（`hooks/useHoldSpaceToDrop.ts`）。メニューからの移動はダイアログ `components/MoveMemoDialog`）、1 行は `components/MemoListItem`、開閉の状態は `hooks/useExpandedMemos.ts`（localStorage）、自動保存は `hooks/useAutoSave.ts`（入力が 0.8 秒止まったら PUT。保存は 1 つずつ順番に、メモを離れるときは残りを保存）。検索はサイドバーの `components/SearchBox`・`SearchResults`（API は呼ばず、一覧から `lib/memoSearch.ts` で探す。本文の文字は `lib/memoText.ts` で JSON から取り出す）
- 使わない引数や変数は消す。`_` で始まる名前にして残す書き方はしない（ESLint でも例外にしていない）
- `as` で型を言い張らない（入力は zod で検証して型を付ける）
- backend の TypeScript は 5.9 系に固定（TypeScript 7 は typescript-eslint が未対応のため）
- 新しい API は「スキーマ → サービス → ルーター → フロント」の順に足す（手順は `/add-api-feature` スキル）
- 生の SQL は書かない。複雑な処理は Prisma の機能、サービス内での組み合わせ、Client Extensions で対処する
- ツールやパッケージを足したら、利用状況を外部に送る機能（テレメトリー）がないか確かめ、あれば止める（止め方は `docs/decisions.md`）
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
- PR は機能 1 つごとに出す。次の機能は、前の PR がマージされた main から切る（ブランチを積み重ねて大きな PR にしない。どうしても同じファイルを続けて直すときだけ積み、上から順にマージする）
- PR は、ユーザーがブラウザで上の compare の URL から作る（`gh` が入っていない PC もある）。AI は PR のタイトルと本文を用意して渡す（タイトルに `feat:` などは付けない）
- PR の本文やコミットメッセージで `@` を含む言葉（`@dnd-kit/core` など）を書くときは、バッククォートで囲む（GitHub がメンションと見なさないように）
- コミットメッセージは、1 行目に要約、1 行空けて本文

## AI（Claude Code）への決まり

どの PC・どのアカウントの Claude でも同じように進めるため、ここに書いておく。

- 返事・途中経過・まとめは、すべて日本語で書く
- コードを書いたら、変更の内容と設計の意図をユーザーに説明する（発表でユーザーが自分で説明するため）
- 公開リポジトリなので、作業した PC や場所が分かることは書かない。複数の PC を使う理由は「発表当日は別の PC で動かすため」とだけ書く
- 課題ページの内容は、リポジトリにもメモリーにも書かない
- パッケージやブラウザなど、ダウンロードが要るものは、入れる前にユーザーに確かめる

## 進捗

作業を区切るたびに更新する（当日の PC など、別の PC で続きから始めるため）。

- 2026-12-02：フォークして clone。ベースコードを読み、この CLAUDE.md とスキルを作成。機能の実装はまだ
- 2026-12-03：計画を作成。コンテナの Node を 24.2.0 にそろえ、ブランチと PR の流れをルール化。Mac と Windows のどちらでも動く手順を整備（Windows は WSL 2・Docker Desktop・mise）。backend を TypeScript 化（PR #2、マージ済み）。今後の方針：ORM は Prisma、API の入出力は zod（`schemas/` に置き、OpenAPI と HTML ドキュメントを生成）、生の SQL は書かない。CI（GitHub Actions：Lint・型チェック・ビルド）を追加（PR #3、マージ済み）
- 2026-12-04：ORM を Sequelize から Prisma 7 に移行（PR #4、マージ済み）。`init.sql` をやめ、`schema.prisma`・マイグレーション・seed に一元化。API の土台を追加（PR #5、マージ済み）：zod のスキーマ、`createApiRouter` / `handle()`、共通のエラー処理、Swagger UI、OpenAPI からフロントの型を生成。サインイン失敗は 401 に。テレメトリー（Redocly・Scarf）を止める方針に。pgAdmin に接続先を自動で登録（PR #6、マージ済み）。JWT の secret を環境変数へ（PR #7、マージ済み。`npm run env:setup` で自動生成、`jsonwebtoken` 9 系へ）。使っていないパッケージを削除（PR #8、マージ済み）。メモの API（一覧・取得・作成・更新・削除）を追加（PR #9、マージ済み）。一覧のレスポンスを `{ items: [...] }` に（PR #10、マージ済み）。一覧は今は更新日時の新しい順だが、サイドバー＋自動保存の画面にするときは、自動保存のたびに並びが動かないよう、`articles` に `position` 列を足してドラッグで並べ替えられるようにする（決定済み）
- 2026-12-05：画面の仕様書を `docs/screens/` に書く（`docs/screens`）。まずシンプル版（一覧ページと、追加・編集ページを分ける）で書き、画面を作る。サイドバーの 1 画面にするときに仕様書も直す。ログインの持ち方を決定：トークンは Express が httpOnly の Cookie で発行する（`feat/cookie-auth`）。CORS は `FRONTEND_ORIGIN`（初期値 `http://localhost:3000`）＋ `credentials: true`。再読み込みしたら、ブラウザから `GET /users/me` を 1 回呼んでログイン状態を戻す。`POST /auth/signout` で Cookie を消す。有効期限は 1 時間で、ログインが必要な API を呼ぶたびに `handle()` が発行し直す（スライディング）。Next.js のサーバーでの検証やリフレッシュトークンは改善点として docs に書く。順番は cookie-auth → メモの画面 → README などの提出物
- 2026-12-05（続き）：画面の仕様書をマージ（PR #11）。ログインを httpOnly の Cookie に変更（`feat/cookie-auth`）：サインインで Cookie を発行、`authenticate` が検証して期限を延ばす、`POST /auth/signout`・`GET /users/me` を追加、フロントは `apiFetch()` と `/users/me` でログイン状態を戻す。curl とブラウザで確認済み（再読み込みしてもログインが続く、`document.cookie` にトークンが出ない、他人のメモは 404）。テストの方針を決定：単体テスト（vitest。`AuthService` と zod のスキーマ）と E2E（Playwright。画面の流れ＋ `page.request` で他人のメモは 404）。supertest は使わない。順番は cookie-auth → メモの画面 → テスト → README などの提出物
- 2026-12-05（続き 2）：Cookie 認証をマージ（PR #12）。メモの画面を作成（`feat/memo-screens`）：トップ（ログイン状態で振り分け）、一覧（削除）、追加・編集（同じ `MemoForm`）、サインイン画面の手直し。共通の `useApi`（401 ならサインイン画面の `?expired=1` へ）と `useRequireLogin`（未ログインならサインイン画面へ）。ブラウザで確認済み。Windows で新しいページが 404 になったので、frontend に `WATCHPACK_POLLING=true` を追加。**これで必須の要件は完了**。次はテスト（vitest・Playwright）→ README などの提出物
- 2026-12-05（続き 3）：メモの画面をマージ（PR #13）。backend のテストを追加（`test/unit`）：vitest の単体テスト（`AuthService`・入力のバリデーション）と、supertest の API テスト（認証・Cookie・CORS・ステータス・本文の形。サービスはモック）。他人のメモに触れないことだけは例外として、Prisma をモックにした `ArticleService` の単体テストも書いた（curl で sample の Cookie から other のメモを DELETE・PUT・GET しても 404 で、メモが残ることも確認済み）。計 91 件、CI でも実行。テストのために Express の組み立てを `src/app.ts` の `createApp()` に分けた。次は E2E（Playwright）
- 2026-12-05（続き 4）：テストをマージ（PR #14）。画面を Tailwind ＋ shadcn/ui でサイドバー＋自動保存の 1 画面に作り直すことを決定。その前にユーザー登録を作成（`feat/signup`）：`POST /users`（201・Cookie を発行してそのままログイン・登録済みは 409）、画面 `/signup`（確認用パスワードは画面だけ）、パスワードを bcrypt（`bcryptjs`。ネイティブのビルドが要らない）に変更、サインインは email で探して照合する形に。seed は起動のたびにテストユーザーのパスワードを bcrypt のハッシュに置き換えるので、DB を作り直さなくてよい（API の `node_modules` のボリュームは作り直す）。curl とブラウザで確認済み。テストは計 110 件。次はサイドバーの 1 画面（仕様書 → Tailwind・shadcn/ui の導入 → 作り直し）→ 提出物
- 2026-12-05（続き 5）：ユーザー登録をマージ（PR #15）。画面をサイドバー＋エディターの 1 画面に作り直し：Tailwind CSS v4 ＋ shadcn/ui（Radix）を導入（テレメトリーなしを確認。React 18 なので `Button`・`Input`・`AlertDialogOverlay` を forwardRef に直した。フォントは Web フォントを読まず OS の日本語フォント）。メモは `/memos`・`/memos/[id]` の 1 画面（左にサイドバー、右にエディター、0.8 秒のデバウンスで自動保存、削除は確認ダイアログ＋トースト、ユーザーのメニューにログアウト）。API はタイトルを空でもよくし、一覧を作成日時の新しい順に（インデックスもマイグレーションで変更）。ドラッグでの並べ替え（`position` 列）は改善点に回した。サインイン・登録画面も shadcn/ui のカードに。CSS Modules・Header・MemoList・MemoForm は削除。frontend の `node_modules` のボリュームは作り直す。ブラウザで確認済み。次は提出物（README、ER 図・構成図、テスト方針、改善点）
- 2026-12-07：別の PC で再開（`node_modules` のボリュームを作り直し、必須・任意の要件がブラウザで動くことを確認）。発表は 2026-12-09。今日の予定：午前はブロックのエディターとマークダウン（`feat/block-editor`。BlockNote、保存はマークダウンの文字列で `content` 列に入れ、API・DB は変えない）、午後は提出物（README の書き直し、ER 図・構成図、テスト方針、改善点）。README には、課題の構成（ルーター・サービス・モデル）とこのリポジトリの場所の対応を載せる（モデルは Prisma に移したので `prisma/schema.prisma`）。明日は発表の準備と予備
- 2026-12-07（続き）：本文のエディター（BlockNote の shadcn 版）は React 19 向けで、React 18 ではブロックの取っ手のメニューが表示されなかった（2 回押すとブロックが消える）。Next.js 15・React 19 に上げて直した（`params`・`searchParams` が Promise になったので 2 つのページを直した）。frontend の `node_modules` のボリュームは作り直す
- 2026-12-07（続き 2）：サイドバーのメモをドラッグで並べ替えられるようにした（`feat/sidebar-reorder`）：`articles` に `position` 列（マイグレーション）、`PUT /articles/order`（他人のメモが混ざる・一覧が古いなら 409）、サイドバーは dnd-kit（キーボードでも並べ替えられる）。テストは計 130 件。curl とブラウザで確認済み。このあと、ページの入れ子（`parent_id`）→ セクション分けの順で作る予定。明日の午前は提出物と発表の準備にあてる
- 2026-12-07（続き 3）：並べ替えをマージ（PR #18・#19）。メモの中にメモを作れるようにした（`feat/nested-pages`）：`articles` に `parent_id`（マイグレーション。親を消すと中のメモも消える）、作成で `parentId`、並べ替えは親ごと、移動 `PUT /articles/:id/move`（自分の中へは 400）。サイドバーは木の形（開閉・＋で中に作る・「…」の移動と削除・←→ で開閉）、エディターの上にパンくず。ドラッグは同じ階層の中だけ（別の階層へのドラッグは改善点）。テストは計 157 件。curl とブラウザで確認済み。次はセクション分け、または提出物
- 2026-12-07（続き 4）：入れ子をコミット（`feat/nested-pages`。まだ push していない）。本文の保存を、マークダウンからブロックの JSON に変えた（`feat/json-content`）：マークダウンへの書き出しでは中のブロック（Tab の字下げ）が消えるため。DB と API の形は変えず、前のマークダウンのメモも読める。色・下線・配置・折りたたみ・表を使えるようにした（画像などと絵文字は外部から読み込むので外したまま）。テストは計 159 件。ブラウザで、入れ子・色・折りたたみが開き直しても残ることを確認済み。次はページへのリンク、またはセクション分け、または提出物
- 2026-12-07（続き 5）：本文の JSON 保存をコミット（`feat/json-content`）。本文の中に、ほかのメモへのリンクを入れられるようにした（`feat/page-links`）：`@` を打つか「/」→「ページへのリンク」でメモを選ぶ。保存はリンク先の ID だけで、タイトルは一覧から引く（名前を変えても追従。消したメモは「削除されたメモ」）。API・DB の変更なし。ブラウザで確認済み。次はサイドバーのセクション分け（「メモ」以外の見出しを足す）、そのあと提出物
- 2026-12-07（続き 6）：ページへのリンクをマージ（PR #20・#21・#22 に分けた）。サイドバーにセクション（「メモ」以外の見出し）を足した（`feat/sections`）：`sections` テーブルと `articles.section_id`（一番上の階層のメモだけ。マイグレーション）、`/sections` の API（一覧・作成・名前の変更・並べ替え・削除。消すと中のメモも消える）、メモの作成・並べ替え・移動にセクションを足した。画面は、見出しの「…」（名前を変更・上へ・下へ・削除）と ＋、「セクションを追加」、移動のダイアログにセクション。テストは計 215 件。curl とブラウザで確認済み。次はお気に入り（別の PR）、そのあと提出物
- 2026-12-07（続き 7）：セクションをマージ（PR #23）。提出物のドキュメントを作成（`docs/deliverables`）：README を書き直し（概要・機能・動かし方・課題の構成とこのリポジトリの場所の対応・ドキュメントの一覧・AI を使った開発の進め方）、構成図・ER 図・テスト方針・改善点を追加。README の画面のスクショはまだ（発表用のデータを用意してから撮る）。次はお気に入り（別の PR）
- 2026-12-07（続き 8）：提出物のドキュメントをマージ（PR #24）。設定ページを作成（`feat/settings`）：`PUT /users/me`（名前だけ。メールアドレスは表示だけで変えない）・`PUT /users/me/password`（今のパスワードを確認。違えば 400）、画面 `/settings`（プロフィールとパスワードの 2 つのカード。サイドバーのユーザーのメニューに「設定」）、入力のルールを登録と共通に（`lib/userRules.ts`）。テストは計 230 件。curl とブラウザで確認済み（確認用のユーザー settings-check3@test.com をローカルの DB に作った）。E2E（Playwright 1.65.2）を `e2e/` に追加（ログイン・メモの作成と削除・他人のメモは 404・設定・期限切れの 8 件。開発用のサーバーの初めてのコンパイルで落ちないよう、事前に画面を開く `global-setup.ts`）。親・セクションの外部キーを author_id との組（複合の外部キー）に変えた（マイグレーション `same_author_foreign_keys`。他人のセクション・メモを指すデータを DB が拒否することを psql で確認）。あわせて見た目を shadcn/ui の初めの白黒から変えた（アプリの色をティールに、エディターを白い「紙」として浮かせる、ロゴを上・ユーザーのメニューを下に）。ログインが切れたときに「読み込み中…」のまま止まることがあったのを直した（サインイン画面への移動を `useRequireLogin` の 1 か所にまとめ、`useApi` とログアウトは移動しない。移るまでの間は「サインイン画面へ移動しています…」とリンクを出す。期限切れで移ったときは、前の画面のエラーの通知を消す）。止まって見えたのは、ファイルを直した直後に開発用のサーバーの再コンパイル（数十秒）を待っていたのも重なっていた。サイドバーの何もないところで ⌘A を押すと画面全体が選ばれるのを止めた（`usePreventPageSelectAll`）。保存の履歴（アーカイブ）は作りかけたが、使い道がないので取り消した（DB のテーブルも消した）。サイドバーに検索を足した（ダイアログではなく、サイドバーのメモの木の代わりに結果を出す）：API・DB は変えず、画面が持っている全メモから探す。本文は JSON から見えている文字だけを取り出す（`lib/memoText.ts`。JSON のキーや色の名前には当たらない）。範囲は「すべて」か 1 つのセクション（見出しの「…」→「このセクション内を検索」でも）。⌘K で欄へ、↓↑ で結果を移る。E2E は 10 件（`search.spec.ts` を追加）。次はコミット（12-08 以降。機能ごとに PR を分ける）→ URL を貼ったときのカード（設計を相談中）
- 2026-12-08：12-07 の作業を機能ごとに 8 つの PR に分けてマージ（PR #25 メモの画面の小さな不具合、#26 複合の外部キー、#27 見た目、#28 期限切れで止まる件、#29 設定、#30 E2E、#31 ⌘A、#32 検索）。同じファイルを複数の機能で直していたので、前の機能のブランチの上に次のブランチを積み、上から順にマージした。main で、backend のテスト 230 件・lint・型チェック、frontend の lint・型チェック、E2E 10 件が通ることと、ブラウザで一通りの操作（登録・ブロック・入れ子・セクションの作成・名前の変更・並べ替え・削除・移動・キーボードでの並べ替え・ページへのリンクと「削除されたメモ」・検索・⌘A・設定・期限切れ）を確認済み。ブランチを切り替えた直後に、nodemon の再起動が重なって backend が止まることがあった（`EADDRINUSE`。`docker compose restart mavs-task-api` で戻る）。次は URL を貼ったときのカード（設計を相談中）、README のスクショ、発表の準備
- 2026-12-08（続き）：URL を貼ったときのカードは、SSRF の心配のない YouTube だけにした（PR #33）：URL から動画の ID だけを取り出し、サーバーが決まった 2 か所（`www.youtube.com/oembed`・`i.ytimg.com`）へ取りに行く。▶ を押すまでブラウザは YouTube と通信しない（再生は youtube-nocookie.com）。本文に画像を貼れるようにした（PR #34）：中身は DB に入れず Docker のボリューム（`mavs-task-uploads`）、DB の `images` には ID（UUID）・持ち主・種類・大きさだけ、本文には ID だけを書く。種類は中身の先頭のバイトで確かめる（SVG は不可）。`route()` に `rawBody`（バイト列で受け取る）と `file`（ファイルを返す）を足した。検索の当たったところを黄色にした（PR #35）。使われていない画像を API の起動のたびに消すようにした（`feat/image-cleanup`。待つ時間は「上げてから」1 日で測る限界があり、「使われなくなってから」で測るのは改善点）。テストは計 292 件、E2E は 13 件。**発表の PC では、`git pull` のあと一度 `docker compose up --build` で起動する**（画像のボリュームと、API が書けるフォルダを作るため。パッケージは足していないので node_modules のボリュームは作り直さなくてよい）。次は README の画面のスクショと発表の準備
- 2026-12-08（続き 2）：ドキュメント全体を今のコードに合わせて直した（`docs/maintenance`。画面の仕様書の文言・API の一覧、構成図に 413・502 と画像の受け取り、ER 図、テスト方針の例外、技術選定に複合の外部キーの節、スキル）。別の PC・別の GitHub アカウントでも起動まで進められるよう、clone を HTTPS に（動かすだけならアカウント不要、push は Collaborators への招待が要る）、`mise trust` を足し、AI への作業の決まりを CLAUDE.md に書いた。次は発表の準備
- 2026-12-08（続き 3）：課題の要件を、API・画面・E2E・DB で確かめ直した（すべて満たしている。設定は課題の任意要件ではなく「その他」なので、README・要件の一覧を直した。PR #39）。E2E の検索のテストが 1 回落ちたのは、ほかのプロジェクトのコンテナで Docker が混み、開発用のサーバーの返事が 20〜30 秒かかったため（くり返すと通る）。seed で sample に見本のメモ（セクション 3 つ・21 件。`prisma/demoMemos.ts`）を入れるようにした（`feat/demo-seed`。新しい DB のときだけ入る）。README を見直し（初めての起動の時間、DB の初期化で消えるもの、課題の構成との対応）、発表の準備を `docs/presentation.md` にまとめた（デモの順番・話すこと・聞かれそうなこと・困ったとき）。**発表の PC では**：HTTPS で clone → `/setup-dev-env` で起動 → コミットするなら SSH キーを作って登録 → 使っていない Docker のコンテナを止める → `docs/presentation.md` の「始める前のチェック」
- 2026-12-08（続き 4）：検索で、カタカナ・ひらがなを区別しないようにした（`feat/kana-search`。`lib/memoSearch.ts` の文字をそろえる処理に、カタカナ → ひらがなを足した。半角の濁点・半濁点は前の文字と一緒にそろえる）。E2E は 14 件。検索を DB で行う案は、一覧をページに分けていない（全メモを画面が持っている）ので見送った
- 2026-12-08（続き 5）：画面仕様書を、一般的な画面仕様書の形にそろえた（`docs/screen-spec-format`）：4 画面とも、画面 ID・番号付きの画面イメージ（Playwright で撮り、部品に番号の丸を重ねる。`e2e` の `npm run screenshots`）・画面項目（No.・I/O・必須・最小・最大・初期値）・イベント（処理とメッセージ）の順。README の「画面の流れ」は「画面遷移図」と呼び、仕様書の見方（I/O の意味）を足した。ER 図とテーブル定義を `schema.prisma` から作るようにした（`prisma-markdown` 4.0.1。テレメトリーなし。テーブル・列の説明は `///` コメントへ移し、`npm run docs:er` で `docs/er.md` に書き出す。CI で一致を確認）。全体を見渡す基本設計書 `docs/basic-design.md` を足した（機能 ID・画面 ID・API の一覧・非機能。細かいところは各ドキュメントへのリンク）。納品物のフォルダ `deliverables/` に、各ドキュメントの PDF（9 本）を置いた（`e2e` の `npm run pdf`。marked・mermaid・github-markdown-css を e2e に入れ、Playwright のブラウザで印刷。API 仕様は openapi.json から表を作る）。API 仕様の HTML（`docs/api/index.html`。Redoc）もコミットするようにし、納品物にも入れた（PDF とは別に `deliverables/html/`）。納品物のテスト方針をテスト設計書（`docs/test-design.md`＋テストのコードから作る `docs/test-cases.md`）に入れ替え、改善点は「現行からのブラッシュアップ案」と名前を変えた。テストの名前で `$label` のあとに日本語が続くと変数名の一部になって「undefined」と出ていたので、「」で区切った
- 2026-12-09：発表の当日。発表の PC で環境を作り直した（mise・Docker Desktop・SSH キー）。本文の列を `TEXT` から `JSONB` に変えた（`feat/jsonb-content`）：API もブロックの配列でやり取りし（`ArticleContent`。前のマークダウンの本文は文字列のまま）、画面は `JSON.stringify`・`JSON.parse` をやめた。Prisma のマイグレーションは列を作り直して本文が消えるので、中身を変換する SQL に書き換えた（`20261209021700_articles_content_jsonb`）。テストは計 314 件。**取り込んだ PC では、API を起動し直すとマイグレーションが流れる**（`docker compose up --build`、または `docker compose restart mavs-task-api`）。次はマークダウンへの書き出し（別の PR）
- 2026-12-09（続き）：JSONB の PR をマージ（PR #48）。コメント機能を作った（`feat/comments`）：`comments` テーブル（`thread_id` が空ならこのメモへのコメント、UUID なら選択箇所へのコメント）と `/articles/:id/comments` の API、本文の下のコメント欄、本文の文字を選んでツールバーの「コメント」→ 黄色の印と吹き出し（返信・書き直し・削除）。個人利用（メモの持ち主だけ。依頼した人に確認済み）で、共有は改善案。BlockNote 標準のコメント機能は、印が保存用の JSON に入らないので使わず、文字の書式 `commentThread` で自作した。テストは backend 352 件・E2E 17 件。マークダウンの書き出しは、コメントのあとに作る（移行用。範囲は未定）。見本のメモにもコメントを入れた（新しい DB のときだけ。今の DB には入らない）
- 2026-12-09（続き 2）：コメント機能をマージ（PR #49）。サイドバーのドラッグで、メモを階層・セクションをまたいで動かせるようにし、セクションの見出しもドラッグで並べ替えられるようにした（`feat/drag-move`）：サイドバー全体を 1 つの DndContext にし、見出しと見えているメモの行を 1 列にして扱う（`components/SidebarTree`・`lib/sidebarTree.ts`。dnd-kit の木の並べ替えの例と同じ考え方で、上下で場所、左右で深さを選ぶ）。API・DB は変えていない（同じ親の中は `PUT /articles/order`、またぐときは `PUT /articles/:id/move`、セクションは `PUT /sections/order`）。`MemoTree` は消した。E2E は 21 件（`drag.spec.ts` を追加）
