# メモアプリ（ログイン機能付き）

Next.js と Express.js で作った、ログイン機能付きのメモ帳アプリです。左のサイドバーでメモを選び、右でそのまま書けます。保存ボタンはなく、入力が止まると自動で保存します。

- フロントエンド：Next.js 15・React 19（TypeScript）、Tailwind CSS v4・shadcn/ui、BlockNote（本文のエディター）、dnd-kit（ドラッグでの並べ替え・移動）
- バックエンド：Express 4・Prisma 7（TypeScript）、zod（入出力の検証と API のドキュメント）、JWT（httpOnly の Cookie）
- DB：PostgreSQL 12
- 実行環境：Docker Compose、GitHub Actions（CI）

## 機能

### 課題の必須の機能

| 機能 | 内容 |
|---|---|
| ログイン | メールアドレスとパスワードでログインする。トークンは httpOnly の Cookie で持つ（画面の JavaScript からは読めない）。操作している間はログインが続く |
| メモの一覧 | ログイン中のユーザーのメモだけを、サイドバーに表示する。「…」→「削除」で、確認のあと削除する |
| メモの追加・編集 | タイトルと本文。「新しいメモ」を押すとすぐに作って開き、入力が 0.8 秒止まると自動で保存する |

### 課題の任意の機能

| 機能 | 内容 |
|---|---|
| ユーザー登録 | ユーザー名・メールアドレス・パスワードで登録し、そのままログインした状態になる。パスワードは bcrypt のハッシュで保存する |

### 追加した機能（課題の「その他、アプリに必要だと思う機能」）

| 機能 | 内容 |
|---|---|
| ブロックのエディター | 本文を見出し・箇条書き・チェックリスト・折りたたみ・表・コードなどのブロックで書ける。`/` でブロックを選び、`# ` などのマークダウンの書き方でも変わる。色や字下げ（入れ子）も保存する |
| ページへのリンク | 本文の中で `@` を打つか、「/」→「ページへのリンク」で、ほかのメモへのリンクを入れられる。リンク先の名前を変えると、リンクの表示も変わる |
| 画像 | スクリーンショットを本文の空の行に貼る（⌘V）か、「/」→「画像」で選ぶと、本文に画像が入る。画像の中身は DB ではなく置き場所（Docker のボリューム）に置き、上げた本人だけが見られる。どのメモにも使われていない画像は、API の起動のたびに消える |
| YouTube の動画 | 本文の空の行に YouTube の URL を貼ると、タイトル・サムネイルのカードになり、▶ でその場で再生できる。情報はサーバーが決まった場所（YouTube）からだけ取ってくる |
| メモの中のメモ | メモの中にメモを作れる（何段でも）。サイドバーは木の形で開閉でき、エディターの上にパンくずを出す。「移動」で別の場所へ動かせる |
| 並べ替え・移動 | サイドバーのメモを、ドラッグ（キーボードでも）で好きな場所へ動かせる。左右にずらすと、ほかのメモの中へ入れたり出したりでき、別のセクションへも動かせる。セクションの見出しもドラッグで並べ替えられる。並び順は保存される |
| セクション | サイドバーに「メモ」以外の見出しを作り、メモを分けられる（名前の変更・並べ替え・削除） |
| 検索 | サイドバーの検索の欄（⌘K）で、タイトルと本文から探す。全角・半角、大文字・小文字、カタカナ・ひらがなは区別しない。すべてのメモか、1 つのセクションの中だけかを選べる。結果はメモの木の代わりに出し、当たったところに色を付ける |
| コメント | メモにあとから補足を残せる。本文の下に「このメモへのコメント」（ブログのコメント欄のように）、本文の文字を選んでツールバーの「コメント」を押すと、その箇所への吹き出しのコメント（返信もできる）。どちらもユーザー名と日時を出し、書き直し・削除ができる。今はメモの持ち主だけが使う（個人利用） |
| 設定 | ユーザー名とパスワードを、あとから変えられる（パスワードは今のパスワードを確かめてから）。メールアドレスは表示するだけ。サイドバーの下のユーザーのメニュー →「設定」 |
| API のドキュメント | zod のスキーマから OpenAPI を作り、Swagger UI で見て試せる |

各画面の細かい仕様は [docs/screens/](docs/screens/README.md) にあります。

## 動かし方

Docker Desktop と mise（Node のバージョンをそろえる道具）を入れておきます。Node のバージョンは 24.2.0 です（`mise.toml`）。公開リポジトリなので、動かすだけなら GitHub のアカウントも SSH キーも要りません（HTTPS で clone します）。

```bash
git clone https://github.com/nakano-r1126/mavs-task-nextjs.git
cd mavs-task-nextjs
mise trust && mise install
```

`mise trust` は、このフォルダの `mise.toml`（中身は Node のバージョンの指定だけ）を使ってよいと mise に伝えるものです。

```bash
cd frontend && npm install && cp .env.example .env
```

```bash
cd ../backend && npm install && npm run env:setup
```

`npm run env:setup` は `backend/.env` を作り、JWT の署名の鍵（`JWT_SECRET`）をランダムに入れます（Docker の起動時にも自動で実行されます）。

```bash
cd .. && docker compose up --build
```

起動すると、DB のテーブルの作成（マイグレーション）と、テストユーザー・見本のメモの投入も自動で行います（見本のメモは、DB が空のときだけ入ります）。

初めての起動は、イメージの作成とパッケージの用意で数分かかります。開発用のサーバーなので、画面も初めて開くときはコンパイルに数十秒かかることがあります。

| URL | 内容 |
|---|---|
| http://localhost:3000 | アプリ |
| http://localhost:3001/api-docs | API のドキュメント（Swagger UI。ログインした状態なら、その場で試せる） |
| http://localhost | pgAdmin（DB のテーブルを見る。下の「DB を見る」） |

### テストユーザー

| メールアドレス | パスワード | 用途 |
|---|---|---|
| sample@test.com | password | 普段の確認用。見本のメモ（セクション 3 つ・入れ子・いろいろなブロック・ページへのリンク・コメント）が 21 件入っている |
| other@test.com | password | 他人のメモが見えないことの確認用（メモが 1 件ある） |

`/signup` から新しく登録することもできます。

### チェック・テスト

```bash
cd backend && npm run lint && npm run typecheck && npm test
```

```bash
cd frontend && npm run lint && npm run typecheck
```

同じチェック（とビルド）を、PR と main への push のたびに GitHub Actions が実行します。

### E2E（Playwright）

```bash
cd e2e
npm install
npm run install:browser   # 初めてだけ。テスト用の Chromium（約 150MB）を入れる
npm test                  # アプリ（docker compose up）を起動してから実行する
npm run report            # 結果を HTML で開く
```

### DB を初期化し直す

```bash
docker compose down -v && docker compose up --build
```

DB のデータ（ユーザー・メモ・セクション・コメント）と、上げた画像、コンテナの中の `node_modules` が消え、起動時にテストユーザーと見本のメモが入り直します（`node_modules` を入れ直すので、起動に数分かかります）。

## 課題の構成と、このリポジトリの場所

課題のベースの構成（ルーター・サービス・モデル）に、API の入出力の定義（スキーマ）を足しています。

| 課題の構成 | このリポジトリの場所 | 役割 |
|---|---|---|
| ルーター | `backend/src/routes/<機能>/<機能>.router.ts` | URL・入出力のスキーマ・処理を `route()` で書く。1 つの定義から、Express のルートと API のドキュメントの両方が作られる。課題でルーターの役割とされている、リクエストの値の取り出し・HTTP のステータスの設定・レスポンスの整形・エラー処理は、`route()` の中の `handle()` と `middleware/errorHandler.ts` にまとめた（どのルーターでも同じ書き方になるように） |
| サービス | `backend/src/services/<機能>/<機能>Service.ts` | 処理の中身と DB の読み書き。必ずログイン中のユーザーで絞り込む |
| モデル | `backend/prisma/schema.prisma` | テーブルの定義。課題のベースでは `backend/src/models`（Sequelize のモデル）だったが、Prisma に移した。マイグレーションと型はここから作る |
| （追加）スキーマ | `backend/src/schemas/<機能>.schema.ts` | 入出力の形を zod で書く。入力チェック・型・API のドキュメントのもと |
| 画面 | `frontend/src/app/` | ページは `(default)/`、部品は `components/`、共有する状態は `contexts/` |

```
frontend/        Next.js（画面）                     → http://localhost:3000
backend/         Express + Prisma（API）              → http://localhost:3001
  prisma/          テーブルの定義・マイグレーション・テストユーザーと見本のメモ
  src/routes/      ルーター
  src/services/    サービス
  src/schemas/     入出力のスキーマ（zod）
  src/middleware/  認証・エラー処理
  src/storage/     画像の置き場所（ローカルは Docker のボリューム）
e2e/             E2E テスト（Playwright）。本物のブラウザと DB で画面の流れを確かめる
docs/            ドキュメント
.github/         CI（GitHub Actions）と PR のテンプレート
.claude/skills/  AI（Claude Code）に作業の手順を教えるファイル
CLAUDE.md        AI に渡すプロジェクトの説明と決まりごと・作業の進捗
```

## ドキュメント

| ドキュメント | 内容 |
|---|---|
| [基本設計書](docs/basic-design.md) | 全体を 1 本で見渡す設計書（概要・構成・機能一覧・画面・API・データ・非機能）。細かいところは下の各ドキュメントへ |
| [画面仕様書](docs/screens/README.md) | 画面の一覧と画面遷移図。各画面は、番号付きの画面イメージ・画面項目・イベント（処理とメッセージ）の順 |
| [構成図](docs/architecture.md) | 全体の構成、ログインの流れ、バックエンドの層、フロントの構成 |
| [ER 図・テーブル定義](docs/er.md) | ER 図と、テーブル・列の説明。`schema.prisma` から作る（`npm run docs:er`） |
| [API 仕様](docs/api/openapi.json) | OpenAPI（JSON）。起動中なら http://localhost:3001/api-docs で見られる。HTML 版は [docs/api/index.html](docs/api/index.html)（ブラウザで開くだけで読める。`cd backend && npm run docs:api` で作り直す） |
| [テスト設計書](docs/test-design.md) | 機能ごとのテストの観点と、どのテストで確かめるか。テストケースの一覧は [test-cases.md](docs/test-cases.md)（テストのコードから作る） |
| [テスト方針](docs/testing.md) | テストの種類ごとの役割、例外にしたテスト、一覧 |
| [技術選定の要点（簡易版）](docs/decisions-summary.md) | 技術選定の理由のうち、今の作りの判断だけを短くまとめたもの。まずはこちら |
| [技術選定の理由](docs/decisions.md) | なぜこの技術・作りにしたか、比べた案（詳しい版） |
| [現行からのブラッシュアップ案](docs/improvements.md) | 今の作りから、続けるなら手を入れたいところ（優先度付き） |
| [発表の準備](docs/presentation.md) | デモの順番・話すこと・聞かれそうなこと |

### 納品物（PDF）

上のドキュメントのうち、次の 9 本を PDF にしたものを [deliverables/](deliverables/) に置いている（元の Markdown はそのまま。テスト方針と発表の準備は除く）。README・基本設計書・画面仕様書・構成図・ER 図とテーブル定義・API 仕様・テスト設計書・技術選定の理由・現行からのブラッシュアップ案の 9 本。技術選定の理由には、冒頭に簡易版（`docs/decisions-summary.md`）を付ける。テスト設計書には、テストのコードから作ったテストケースの一覧（`docs/test-cases.md`。PDF を作るときに作り直す）も付ける。ドキュメントを直したら作り直す。

```bash
cd e2e && npm run pdf
```

Markdown を HTML にして（marked・github-markdown-css。図は mermaid が描く）、Playwright のブラウザで PDF に印刷する（`e2e/pdf/build.mjs`）。API 仕様は `docs/api/openapi.json` から表を作り、HTML 版（`docs/api/index.html`）は `deliverables/html/API仕様.html` に置く（backend の `npm run docs:api` でも、作るたびにここへコピーする）。

## 開発の進め方

- 機能ごとにブランチを切り、PR を出して main にマージする（GitHub の PR で、何をなぜ変えたかが追える）
- PR では、CI（Lint・型チェック・テスト・ビルド・API のドキュメントと型、ER 図がコードと合っているか）が通ることを確かめる
- AI（Claude Code）を使って開発した。`CLAUDE.md` にプロジェクトの決まりごとと進捗を、`.claude/skills/` に「API を足す手順」「別の PC で環境を作る手順」「作業の引き継ぎ」を書き、どの PC からでも同じやり方で続きから作業できるようにした。AI が書いたコードも、変更の内容と設計の意図を確かめてから取り込んでいる

## DB を見る（pgAdmin）

http://localhost を開き、次のアカウントでログインします。

| メールアドレス | パスワード |
| -------------- | ---------- |
| root@test.com  | root       |

接続先の DB（`postgres`）は、起動したときに自動で登録されます（設定は `pgadmin/servers.json`）。左の一覧の `Servers → postgres` を開くとパスワードを聞かれるので、`root` を入力します（「Save Password」に入れておくと次から聞かれません）。

手で登録し直すときは、次の値を使います。

| タブ | 設定項目 | 設定値 |
| ---------- | -------------------- | -------- |
| General | Name | postgres |
| Connection | Host | postgres |
| | Port | 5432 |
| | Maintenance Database | postgres |
| | Username | root |
| | Password | root |
