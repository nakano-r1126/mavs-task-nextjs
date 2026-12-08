# ER 図

テーブルの定義は `backend/prisma/schema.prisma` にだけ書き、DB のテーブルはそこから作ったマイグレーション（`backend/prisma/migrations/`）で作る。コードでは `User`・`authorId` のように呼び、DB では `users`・`author_id` の名前にしている（`@@map`・`@map`）。

```mermaid
erDiagram
  users ||--o{ articles : "書く（author_id）"
  users ||--o{ sections : "作る（author_id）"
  sections |o--o{ articles : "一番上の階層のメモを入れる（section_id）"
  articles |o--o{ articles : "中にメモを入れる（parent_id）"
  users ||--o{ images : "上げる（author_id）"

  users {
    int id PK
    varchar name "ユーザー名"
    varchar email UK "メールアドレス"
    varchar password "bcrypt のハッシュ"
    timestamp created_at
    timestamp updated_at
  }

  sections {
    int id PK
    varchar name "見出しの名前"
    int position "並び順（小さいほど上）"
    int author_id FK "→ users.id"
    timestamp created_at
    timestamp updated_at
  }

  articles {
    int id PK
    varchar title "タイトル（空でもよい）"
    text content "本文（BlockNote のブロックの JSON）"
    int position "同じ親の中での並び順（小さいほど上）"
    int parent_id FK "親のメモ (parent_id, author_id) → articles(id, author_id)（空なら一番上の階層）"
    int section_id FK "セクション (section_id, author_id) → sections(id, author_id)（空なら「メモ」）"
    int author_id FK "→ users.id"
    timestamp created_at
    timestamp updated_at
  }

  images {
    uuid id PK "置き場所のファイルの名前にも使う"
    varchar mime_type "中身から決めた種類"
    int size "大きさ（バイト）"
    int author_id FK "→ users.id"
    timestamp created_at
  }
```

メモの本文（`articles.content` の JSON）の画像のブロックは、`images.id` を書いて画像を使う。外部キーではない（画像はメモではなくユーザーにひもづけるので、別のメモにコピーしても同じ画像を見られる）。

## テーブル

### users（ユーザー）

| 列 | 型 | 内容 |
|---|---|---|
| id | int（連番） | 主キー |
| name | varchar(255) | ユーザー名 |
| email | varchar(255) | メールアドレス。**UNIQUE**（同じアドレスで 2 回登録すると 409） |
| password | varchar(255) | パスワードの bcrypt のハッシュ（平文は保存しない） |
| created_at・updated_at | timestamp | 作成日時・更新日時 |

### articles（メモ）

課題のベースのテーブル名のまま、メモを入れる（API も `/articles`）。

| 列 | 型 | 内容 |
|---|---|---|
| id | int（連番） | 主キー |
| title | varchar(255) | タイトル。空でもよい（「新しいメモ」を押した瞬間に作るため。画面では「無題」と出す） |
| content | text | 本文。BlockNote のブロックの JSON の文字列（前に保存したメモはマークダウンのことがあり、画面はどちらも読める） |
| position | int | サイドバーの並び順。**同じ親（一番上の階層なら、同じセクション）の中での順番**。新しいメモは一番上（最小値 − 1） |
| parent_id | int（空でもよい） | 親のメモ。空なら一番上の階層。**`(parent_id, author_id)` の組で → `articles(id, author_id)`**（持ち主が同じメモの中にしか入れられない）、**ON DELETE CASCADE**（親を消すと中のメモも消える） |
| section_id | int（空でもよい） | サイドバーのセクション。**一番上の階層のメモにだけ入れ**、中のメモはいつも空（親についていく）。空なら「メモ」。**`(section_id, author_id)` の組で → `sections(id, author_id)`**（持ち主が同じセクションにしか入れられない）、**ON DELETE CASCADE** |
| author_id | int | 書いたユーザー。→ `users.id`、ON DELETE CASCADE |
| created_at・updated_at | timestamp | 作成日時・更新日時（並べ替え・移動では更新日時を変えない） |

インデックス：`(author_id, position, created_at DESC)`（サイドバーの一覧の順）、`(parent_id)`、`(section_id)`。PostgreSQL は外部キーにインデックスを自動で作らないので、絞り込みや CASCADE で使う列に付けている。一意の制約 `(id, author_id)`（中のメモが親を、組で指すため）。

### sections（サイドバーのセクション）

| 列 | 型 | 内容 |
|---|---|---|
| id | int（連番） | 主キー |
| name | varchar(255) | 見出しの名前（空白だけは不可） |
| position | int | 並び順。新しいセクションは一番下（最大値 + 1） |
| author_id | int | 作ったユーザー。→ `users.id`、ON DELETE CASCADE |
| created_at・updated_at | timestamp | 作成日時・更新日時 |

インデックス：`(author_id, position)`。一意の制約 `(id, author_id)`（メモがセクションを、組で指すため）。

サイドバーの一番上の「メモ」は、`sections` に行を持たない決まった置き場所（`section_id` が空のメモ）。名前の変更や削除はできない。

### images（本文に貼った画像の情報）

画像の中身（バイト列）は DB に入れず、置き場所（ローカルでは Docker のボリューム `mavs-task-uploads` の `/usr/src/uploads`。本番ならバケット）に、`id` の名前のファイルで置く。

| 列 | 型 | 内容 |
|---|---|---|
| id | uuid | 主キー。サーバーが作る（推測されにくい）。置き場所のファイルの名前にも使う |
| mime_type | varchar(50) | 中身の先頭のバイトから決めた種類（`image/png`・`image/jpeg`・`image/gif`・`image/webp`）。送られてきた種類は使わない |
| size | int | 大きさ（バイト）。5MB まで |
| author_id | int | 上げたユーザー。→ `users.id`、ON DELETE CASCADE（ユーザーを消すと情報も消える。ファイルは、起動のたびの掃除で消える） |
| created_at | timestamp | 上げた日時 |

インデックス：`(author_id)`。

## 決まりごと

- **他人のデータに触らない**：サービスは、どのテーブルでも必ず `author_id`（トークンのユーザー）で絞り込む。親のメモ・移動先・セクションも、サービスで自分のものかを確かめる（他人のもの・ないものは、どちらも 404）
- **他人のセクション・メモを指すデータは、DB も作らせない**：`parent_id`・`section_id` の外部キーは、`author_id` との組（複合の外部キー）にしている。外部キーが `section_id` だけだと、DB は「そのセクションがあるか」しか見ず、A さんのメモが B さんのセクションに入る状態も受け入れてしまう。そうなると A さんの画面からメモが消え、B さんがセクションを消すと CASCADE で A さんのメモまで消える。サービスで確かめ忘れたコードがあっても、こうしたデータを DB が拒否する（守りを 2 段にする。そのときは 500 になる）
- **消すと中身も消える**：ユーザー → そのユーザーのメモ・セクション・画像の情報（画像のファイルは、API の起動のたびの掃除で消える）、セクション → 中の一番上の階層のメモ、メモ → 中のメモ（子・孫…）。どれも DB の ON DELETE CASCADE に任せている
- **親子が輪にならない**：メモを自分自身や自分の中のメモへは動かせない（サービスで、移動先から親をたどって確かめる。400）

## テストデータ（`backend/prisma/seed.ts`）

起動のたびに投入する（何度実行しても同じ状態になるよう upsert）。sample の見本のメモ（`prisma/demoMemos.ts`）は、sample にメモもセクションも 1 件もないとき（新しい DB）だけ入れる。デモで消したり書き換えたりしても、起動のたびに戻さない

| メールアドレス | パスワード | 用途 |
|---|---|---|
| sample@test.com | password | 普段の確認用。見本のメモ（セクション 3 つ・入れ子・いろいろなブロック・ページへのリンク）が 21 件入っている |
| other@test.com | password | 他人のメモに触れないことの確認用（メモが 1 件ある） |

