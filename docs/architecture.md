# 構成図

アプリ全体の構成と、リクエストがどの順に処理されるかをまとめる。技術を選んだ理由は [decisions.md](decisions.md)、テーブルは [er.md](er.md)、API の入出力は [api/openapi.json](api/openapi.json)（起動中なら http://localhost:3001/api-docs ）を見る。

## 全体

```mermaid
flowchart LR
  subgraph browser["ブラウザ"]
    ui["画面（React 19）<br>Cookie はブラウザが持つ<br>（JavaScript からは読めない）"]
  end

  subgraph docker["Docker Compose"]
    next["frontend<br>Next.js 15<br>:3000"]
    api["backend<br>Express 4 + Prisma 7<br>:3001"]
    db[("PostgreSQL 12<br>:5432")]
    uploads[("画像の置き場所<br>ボリューム")]
    pgadmin["pgAdmin 4<br>:80"]
  end

  ui -->|画面の HTML・JS| next
  subgraph youtube["YouTube（外部）"]
    oembed["www.youtube.com/oembed<br>i.ytimg.com"]
    player["youtube-nocookie.com<br>（プレイヤー）"]
  end

  ui -->|"API（fetch、credentials: include）<br>Cookie: token=JWT"| api
  api -->|Prisma| db
  api -->|画像の中身| uploads
  pgadmin -->|テーブルを見る| db
  api -->|"動画のタイトル・サムネイル<br>（決まった 2 か所だけ）"| oembed
  ui -.->|"▶ を押したときだけ"| player
```

- 画面（Next.js）と API（Express）は別のサーバー。ブラウザが API を直接呼ぶ（Next.js のサーバーは API を中継しない）
- 別のオリジン（`:3000` → `:3001`）から Cookie 付きで呼ぶので、API は CORS で `http://localhost:3000` だけを許し、`credentials: true` にしている（`config/cors-config.ts`）
- 本文に貼った画像は、情報（持ち主・種類）を DB に、中身をボリュームのファイルに置く（DB に中身を入れない。本番ならバケットに替える）。画面の `<img>` が API から読む（Cookie で持ち主を確かめる）
- 外部と通信するのは、YouTube の動画のカードだけ。サーバーは決まった 2 か所へ、動画の ID から組み立てた URL で取りに行く（SSRF を防ぐため。[decisions.md](decisions.md) の「YouTube の動画のカード」）。ブラウザは ▶ を押すまで YouTube と通信しない
- 起動すると、backend は `.env` の用意（`JWT_SECRET` がなければ作る）→ Prisma クライアントの生成 → マイグレーション → テストユーザーの投入 をしてから立ち上がる。DB を手で用意しなくてよい

## ログイン（Cookie での認証）の流れ

```mermaid
sequenceDiagram
  participant B as ブラウザ
  participant A as API（Express）
  participant D as DB

  B->>A: POST /auth/signin { email, password }
  A->>D: email でユーザーを 1 人探す
  A->>A: bcrypt でパスワードを照合<br>（いなくてもダミーで照合し、返事の速さを同じにする）
  A-->>B: 200 { id, name, email }<br>Set-Cookie: token=JWT（httpOnly・1 時間）

  Note over B: 再読み込み・URL を直接開いたとき
  B->>A: GET /users/me（Cookie が自動で付く）
  A-->>B: 200 ユーザー / 401

  B->>A: GET /articles（Cookie が自動で付く）
  A->>A: authenticate：JWT を検証し、ユーザー ID を取り出す
  A->>D: author_id = そのユーザー で絞り込む
  A-->>B: 200 { items: [...] }<br>Set-Cookie: 期限を延ばした token（スライディング）

  B->>A: POST /auth/signout
  A-->>B: Cookie を消す
```

- トークン（JWT）の中身は、ユーザー ID（`sub`）だけ。httpOnly の Cookie なので、画面の JavaScript からは読めない（XSS で盗まれにくい）
- 操作している間はログインが続く（API を呼ぶたびに期限を延ばしたトークンを返す）。1 時間操作しないと切れて、画面はサインインへ移る

## バックエンド（Express）の層

課題のベースの構成（ルーター・サービス・モデル）に合わせ、入出力の定義（スキーマ）を足した。リクエストは上から順に流れる。

```mermaid
flowchart TB
  req["リクエスト"] --> cors["CORS・cookie-parser・JSON"]
  cors --> router["ルーター<br>routes/&lt;機能&gt;/&lt;機能&gt;.router.ts"]
  router --> auth["authenticate（auth: true のとき）<br>middleware/authenticate.ts"]
  auth --> raw["express.raw（rawBody のルートだけ）<br>画像のバイト列を読む。認証のあとなので、ログインしていない人の大きな本文は読まない"]
  raw --> handle["handle()：入力の検証（zod）→ ハンドラー → 出力の整形（zod）<br>routes/apiRouter.ts"]
  handle --> service["サービス<br>services/&lt;機能&gt;/&lt;機能&gt;Service.ts"]
  service --> prisma["Prisma（モデル）<br>prisma/schema.prisma"]
  prisma --> db[("PostgreSQL")]
  handle -. 例外 .-> err["errorHandler<br>{ message, issues? } と 400・401・404・409・413・500・502"]
```

| 層 | 場所 | 役割 |
|---|---|---|
| API のスキーマ | `backend/src/schemas/` | 入力・出力の形を zod で書く。入力チェック・TypeScript の型・OpenAPI のドキュメントを、ここ 1 か所から作る |
| ルーター | `backend/src/routes/` | URL・スキーマ・ハンドラーを `route()` で書く。1 つの定義から、Express のルートと API のドキュメントの両方が作られる（コードとドキュメントがずれない） |
| サービス | `backend/src/services/` | 処理の中身。DB の読み書き。**必ずトークンのユーザー（`author_id`）で絞り込み**、他人のもの・ないものは同じ 404 にする |
| モデル | `backend/prisma/schema.prisma` | テーブルの定義。マイグレーションと DB の型はここから作る |
| 共通の処理 | `backend/src/middleware/` | 認証（Cookie の JWT を検証）と、例外をレスポンスに変える処理 |

- 出力もスキーマで整形するので、パスワードや `authorId` などスキーマにない項目は、サービスが返しても外に出ない
- API の型は、OpenAPI から画面側の型（`frontend/src/app/types/api.d.ts`）を自動で作る。CI が、コードとドキュメント・型がずれていないかを確かめる

## フロントエンド（Next.js）の構成

```mermaid
flowchart TB
  layout["app/(default)/layout.tsx<br>LoginProvider：ログイン中のユーザー（GET /users/me）"]
  layout --> signin["/signin・/signup<br>LoginForm・SignupForm"]
  layout --> settings["/settings<br>ProfileForm・PasswordForm"]
  layout --> memosLayout["/memos の layout.tsx<br>MemosProvider：メモとセクションの一覧"]
  memosLayout --> sidebar["Sidebar<br>セクションの見出し・メモの木（SidebarTree）<br>ドラッグでの並べ替え・移動（dnd-kit）・削除"]
  memosLayout --> editor["MemoEditor（/memos/[id]）<br>タイトル・本文（BlockNote）<br>自動保存（useAutoSave）"]
```

| 場所 | 役割 |
|---|---|
| `app/(default)/` | 画面（URL ごとのページ） |
| `app/contexts/` | 画面をまたいで共有する状態。`login.tsx`（ログイン中のユーザー）、`memos.tsx`（メモとセクションの一覧と、その追加・更新・削除・並べ替え・移動） |
| `app/components/` | 画面の部品。`Sidebar`・`SidebarTree`・`MemoListItem`・`MemoEditor`・`MemoContentEditor` など |
| `app/hooks/` | 部品から使う処理。`useAutoSave`（入力が 0.8 秒止まったら保存）、`useApi`（401 ならログインを外す）、`useRequireLogin`（ログインしていなければサインインへ。移動はここだけ）、`useExpandedMemos`（開閉の状態を localStorage に）、`usePreventPageSelectAll`（入力欄の外の ⌘A で画面全体を選ばない）、`useHoldSpaceToDrop`（Space を押したまま ↑↓ で並べ替える） |
| `app/lib/` | 画面に依存しない関数。`api.ts`（Cookie 付きの fetch）、`memoTree.ts`（一覧から木を組み立てる）、`memoText.ts`（本文の JSON から見えている文字だけを取り出す）、`memoSearch.ts`（タイトルと本文から探し、当たったところと前後を返す） |
| `components/ui/` | shadcn/ui の部品（ボタン・ダイアログ・メニューなど） |

- メモの一覧は、画面を開いたときに 1 回だけ取得し、サイドバーとエディターで共有する。メモを切り替えても取り直さない
- 並べ替え・移動は、先に画面を変えてから保存し、失敗したら元に戻す（押した瞬間に結果が見えるように）

## CI（GitHub Actions）

PR と main への push で、次を自動で実行する（`.github/workflows/ci.yml`）。

| 対象 | 確かめること |
|---|---|
| backend | Lint（ESLint）・型チェック・テスト（vitest）・ビルド・`openapi.json` がコードと一致しているか |
| frontend | Lint・`api.d.ts` が `openapi.json` と一致しているか・ビルド |
