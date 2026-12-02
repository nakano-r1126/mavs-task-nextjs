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

- mise がなく Node のバージョンも違う場合は、mise の導入をユーザーに提案する（インストールはユーザーの了承を得てから）
- Docker Desktop が起動していないと `docker compose` が失敗する。起動はユーザーに頼む

## 2. リポジトリの状態を確認する

```bash
git status
git fetch origin
git branch -a
```

- 別PCで push したブランチがあれば、どれで作業を続けるかユーザーに確認する
- SSH キーがないPCでは `git@github.com:` の clone/push が失敗する。その場合は HTTPS の URL を使う（`git remote set-url origin https://github.com/<user>/mavs-task-nextjs.git`）

## 3. パッケージと環境変数

```bash
mise install                         # mise がある場合
cd frontend && npm install
[ -f .env ] || cp .env.example .env  # 既存の .env は上書きしない
cd ../backend && npm install
cd ..
```

## 4. 起動する

```bash
docker compose up --build
```

長く動き続けるので、バックグラウンドかユーザーのターミナルで動かす。
起動したら次を確認する。
- http://localhost:3000 にトップページ（TOP）が出る
- http://localhost:3000/signin で `sample@test.com` / `password` でログインでき、右上にメールアドレスが出る
- http://localhost:3001 で API が応答する（ログに `API Server Start`）

## よくあるトラブル

- **ポートが使われている**（3000 / 3001 / 5432 / 80）：使っているプロセスを調べてユーザーに伝える。勝手に止めない
- **テーブルがない・テストユーザーでログインできない**：`init.sql` は DB ボリュームが空のときだけ実行される。`docker compose down -v` で作り直す（DB のデータが消えるので、先にユーザーに確認する）
- **フロントの変更が反映されない**：`CHOKIDAR_USEPOLLING=true` が設定済み。それでもだめなら `docker compose restart mavs-task`

## 最後に

CLAUDE.md の「進捗」を読み、前回どこまで進んだかをユーザーに伝える。
