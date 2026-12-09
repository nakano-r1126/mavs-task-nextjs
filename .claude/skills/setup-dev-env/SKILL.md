---
name: setup-dev-env
description: 新しいPCでこのリポジトリの開発環境を作り、アプリが動くところまで確認する。clone した直後、別PCで作業を始めるとき、Docker が起動しないときに使う。
---

# 開発環境の構築（新しいPC用）

Windows（PowerShell）と Mac のどちらでも動くようにコマンドを選ぶ。各手順の結果をユーザーに短く伝えながら進める。

## 1. 前提ツールを確認する

```bash
git --version
node --version          # 24.2.0 が理想（mise.toml）
mise --version          # なければ Node 24.2.0 が入っていれば OK
docker compose --help   # 資料の「—-help」は記号が違うので注意
```

- mise がなく Node のバージョンも違う場合は、下の「mise の導入」をユーザーに提案する（インストールはユーザーの了承を得てから）
- Docker Desktop が起動していないと `docker compose` が失敗する。起動はユーザーに頼む

### mise の導入（mise がない場合）

公式インストーラーを使う（https://mise.jdx.dev/getting-started.html ）。ビルド済みのバイナリを `~/.local/bin/mise` に置くだけなので数秒で終わる。

```bash
# Mac / Linux
curl -fsSL https://mise.run | sh
~/.local/bin/mise --version          # 入ったか確認（PATH が通る前なのでフルパスで呼ぶ）

# シェルで有効化（zsh の場合。ページのタブは最初 bash なので注意）
echo 'eval "$(~/.local/bin/mise activate zsh)"' >> "${ZDOTDIR:-$HOME}/.zshrc"
source ~/.zshrc                      # またはターミナルを開き直す
```

```powershell
# Windows（PowerShell）
irm https://mise.run/powershell | iex
```

- **Homebrew は使わない**：OS のバージョンによっては bottle（ビルド済み）がなく、rust・cmake などからソースビルドになり非常に遅い。当日の PC には brew がない可能性もある
- **有効化を先にやる**：Mac は標準で `~/.local/bin` が PATH に入っていないので、有効化前に `mise install` と打つと `command not found: mise` になる。公式ページは有効化を最後（任意）に置いているが、このリポジトリでは `mise install` の前にやる
- **`mise use` は使わない**：リポジトリに `mise.toml`（Node 24.2.0）があるので、リポジトリ直下で `mise install` するだけでよい。`mise trust` を求められたら許可してよい（中身は Node のバージョン指定だけ）
- 確認：リポジトリ直下で `node -v` が `v24.2.0` になる。フォルダの外では元のバージョンに戻る

## 2. リポジトリを用意する

まだ clone していなければ、HTTPS で clone する（公開リポジトリなので、GitHub のアカウント・SSH キー・ログインなしで取れる）。

```bash
git clone https://github.com/nakano-r1126/mavs-task-nextjs.git
cd mavs-task-nextjs
```

clone 済みなら、状態を確認する。

```bash
git status
git fetch origin
git branch -a
```

- 別PCで push したブランチがあれば、どれで作業を続けるかユーザーに確認する
- remote が `git@github.com:`（SSH）で、SSH キーがない PC では fetch・push が失敗する。HTTPS に変える：`git remote set-url origin https://github.com/nakano-r1126/mavs-task-nextjs.git`
- **動かすだけなら GitHub のアカウントは要らない**。push するときだけ、リポジトリに書き込める GitHub のアカウントでの認証が要る（リポジトリの持ち主とは別のアカウントなら、持ち主が Settings → Collaborators で招待しておく）。HTTPS の push には GitHub のパスワードは使えない。Windows は Git for Windows に入っている Git Credential Manager が、初めての push でブラウザのログイン画面を出す。Mac の標準の Git にはそれがないので、パスワードを聞かれたら Personal Access Token（GitHub の Settings → Developer settings で作る）を入れるか、SSH キーを作って GitHub に登録し、remote を SSH にする（どちらにするかはユーザーに選んでもらう）。トークンや秘密鍵をファイルやチャットに書かない
- コミットの名前とメールアドレス（`git config user.name` / `user.email`）が空なら、ユーザーに決めてもらう（勝手に入れない）

### push できるようにする（Mac で SSH キーを作る）

当日もコミット・push するなら、作業を始める前にやっておく（push の直前に止まらないように）。

```bash
ls ~/.ssh/id_ed25519.pub 2>/dev/null || ssh-keygen -t ed25519 -C "<GitHub のメールアドレス>"   # すでに鍵があれば作らない。パスフレーズはユーザーが決めて入力する
pbcopy < ~/.ssh/id_ed25519.pub        # 公開鍵（.pub）をクリップボードへ。秘密鍵（.pub でないほう）は誰にも渡さない
```

1. ユーザーに、GitHub の Settings → SSH and GPG keys → New SSH key で、コピーした公開鍵を貼って登録してもらう（ブラウザでの操作はユーザーが行う）
2. つながるか確かめる：`ssh -T git@github.com`（初めては「Are you sure you want to continue connecting」と聞かれるので yes。`Hi nakano-r1126!` と出れば OK）
3. remote を SSH にする：`git remote set-url origin git@github.com:nakano-r1126/mavs-task-nextjs.git`
4. 試しにブランチを push して通るか確かめる（main には push しない）

- メールアドレスはユーザーに聞く（勝手に入れない）。`-C` はただの目印なので、省いてもよい

## 3. パッケージと環境変数

```bash
mise trust && mise install           # mise がある場合（trust は、このフォルダの mise.toml を使ってよいと伝える）
cd frontend && npm install
[ -f .env ] || cp .env.example .env  # 既存の .env は上書きしない
cd ../backend && npm install         # Prisma クライアント（src/generated/prisma）も生成される
npm run env:setup                    # .env を作り、JWT_SECRET（トークンの署名の鍵）を自動で入れる。既存の値は変えない
cd ../e2e && npm install             # E2E テスト（Playwright）
npm run install:browser              # テスト用の Chromium（約 150MB）。PC ごとに初めてだけ。ダウンロードなのでユーザーに確認してから
cd ..
```

- `frontend/.env` がないと `docker compose up` が `env file ... not found` で止まる
- `backend/.env` の `JWT_SECRET` は PC ごとに別の値でよい（コミットしない）。Docker の起動時にも `npm run env:setup` が動くので、忘れても起動はできる。backend が「JWT_SECRET が設定されていないか、短すぎます」で止まったら `cd backend && npm run env:setup`
- README の `cd ../` は「frontend から1つ上に戻る」意味。リポジトリ直下で打つと親フォルダまで出てしまうので、案内するときは絶対パスか `cd ..\backend` のように書く
- ブランチを切り替えて `package.json` が変わったら、ホスト側でも `npm install` し直す（型チェック用のパッケージが消えていることがある）

## 4. 起動する

```bash
docker compose up --build
```

長く動き続けるので、バックグラウンドかユーザーのターミナルで動かす。
初めての PC・`git pull` のあとは `--build` を付ける（画像の置き場所のボリュームと、API が書き込めるフォルダがイメージの作成時に作られるため）。
起動したら次を確認する。
- http://localhost:3000 を開くと、ログインしていないのでサインイン画面（`/signin`）に移る
- http://localhost:3000/signin で `sample@test.com` / `password` でログインでき、サイドバーの左下に名前とメールアドレスが出る
- http://localhost:3001 で API が応答する（ログに `API Server Start`。`/` にはルートがないので `Cannot GET /`（404）が返るのが正常）

## 5. E2E テストで全体を確かめる

アプリを起動したまま、別のターミナルで実行する。

```bash
cd e2e
npm test          # 21 件、2 分ほど。テストのたびに新しいユーザーを登録するので、sample のデータは変わらない
npm run report    # 結果を HTML で開く（普段のブラウザで開く）
```

- 21 件すべて通れば、画面・API・DB がつながって動いている
- 「http://localhost:3000 に接続できません」で止まったら、アプリが起動していない（4 を先に）
- 初めて開く画面のコンパイルに時間がかかるので、テストの前に `global-setup.ts` が画面を 1 回ずつ開く（数十秒待つことがある）
- トレース（操作の記録）の再生画面は Service Worker が要るので、Claude アプリの中のブラウザでは開けない。普段の Chrome などで開く

## よくあるトラブル

- **画面が移らない・「読み込み中…」や「移動しています…」のまま**：開発用のサーバーがコンパイル中のことが多い（ファイルを直した直後は数十秒かかることがある）。`docker compose logs -f mavs-task` で `Compiled` が出るまで待つ。発表の前には、使う画面を一度ずつ開いておく
- **API がつながらない（E2E が `socket hang up`・`ECONNRESET` で落ちる）**：ブランチの切り替えや `git pull` で backend のファイルが一度にたくさん変わると、nodemon の再起動が重なり、前のプロセスがポート 3001 を使ったまま新しいプロセスが起動できずに止まることがある（`docker compose logs mavs-task-api` に `EADDRINUSE`・`app crashed`）。`docker compose restart mavs-task-api` で戻る（データは消えない）
- **画像を貼るとエラーの通知が出る**（`docker compose logs mavs-task-api` に `EACCES`）：画像の置き場所のフォルダを作る前の古いイメージで動いている。`docker compose up --build` で作り直す（データは消えない）
- **ポートが使われている**（3000 / 3001 / 5432 / 80）：使っているプロセスを調べてユーザーに伝える。勝手に止めない
  - 5432：別プロジェクトの postgres コンテナが多い（`docker ps` で確認）
  - 80：Mac 標準の Apache（`/usr/sbin/httpd`）が使っていることがある。このとき起動しないのは pgAdmin だけで、アプリ本体（3000 / 3001 / postgres）は動く
- **テーブルがない・テストユーザーでログインできない**：テーブルとテストユーザーは、backend の起動時に Prisma（`npm run db:setup`：マイグレーションの適用と seed）が作る。`docker logs mavs-task-api` でエラーを確認する。DB を作り直すときは `docker compose down -v` のあと `docker compose up --build`（DB のデータが消えるので、先にユーザーに確認する）
- **フロントの変更が反映されない・新しく足したページが 404 になる**：`CHOKIDAR_USEPOLLING=true` と `WATCHPACK_POLLING=true` が設定済み（docker-compose.yml を変えたら `docker compose up -d mavs-task` で作り直す）。それでもだめなら `docker compose restart mavs-task`
- **`npm run install:browser` が証明書のエラーで止まる**：通信を検査するプロキシがあるネットワークで起きることがある。証明書の確認を止める設定（`NODE_TLS_REJECT_UNAUTHORIZED=0`）を勝手に入れず、ユーザーに伝える
- **E2E が待ち時間を超えて落ちる**：開発用のサーバーの初めてのコンパイルが遅いだけのことが多い。もう一度 `npm test` を実行する。失敗したテストは `test-results/` にスクリーンショットとトレースが残る
- **backend のパッケージを足したのにコンテナで見つからない**：`node_modules` は名前付きボリュームに残る。`docker compose rm -sf mavs-task-api`、`docker volume rm mavs-task-nextjs_mavs-task-api-molules`、`docker compose up -d --build mavs-task-api` の順で作り直す（DB には影響しない）

## Windows の注意

- WSL 2 が必要。`wsl --install` のあと再起動。`wsl --status` に「仮想化が有効になっていない」と出続けるときは、「Windows の機能の有効化または無効化」で「仮想マシン プラットフォーム」をオンにして再起動する（管理者権限が要るのでユーザーに頼む）。`wsl --install` は Ubuntu も入れるが、Docker Desktop には不要
- Docker Desktop は Per-user / WSL 2 でインストールする。サインインは Skip でよい
- Docker を入れる前から開いているターミナル（Claude アプリのターミナルを含む）は PATH が古く、`docker` が見つからない。アプリを開き直すか、次で PATH を読み直す：
  ```powershell
  $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
  ```
- Windows のフォルダをコンテナに共有すると、ファイル変更の通知が届かない。frontend と backend は `CHOKIDAR_USEPOLLING=true`（frontend は Next.js が Watchpack で監視するので `WATCHPACK_POLLING=true` も）でポーリングにして対処済み
- このアプリ内のターミナルは管理者権限ではない。`dism` など管理者が要るコマンドは、ユーザーに「管理者として実行」した PowerShell で実行してもらう

## 最後に

CLAUDE.md の「進捗」を読み、前回どこまで進んだかをユーザーに伝える。
