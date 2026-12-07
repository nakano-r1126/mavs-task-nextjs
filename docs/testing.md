# テスト方針

## 考え方

テストピラミッドにならい、**種類ごとに確かめることを分け、同じことを何度も確かめない**。細かいルールは速くて安い単体テストで、つながりは API テストで、画面と DB を含む全体は E2E とブラウザで確かめる。

```mermaid
flowchart TB
  e2e["E2E・手での確認（少ない）<br>画面と本物の DB を含む全体"]
  api["API テスト（supertest）<br>HTTP の動き：ルート → 検証 → 認証 → Cookie → ステータス・本文の形"]
  unit["単体テスト（vitest）<br>ルールの細部：入力のバリデーション・トークン・他人のデータに触れないこと"]
  e2e --- api --- unit
```

| 種類 | 道具 | 確かめること | 確かめないこと |
|---|---|---|---|
| 単体テスト | vitest | zod のスキーマ（境界値・空白・日本語の文言・受け取らない項目）、`AuthService`（トークンの発行・検証・期限）、`ArticleService`・`SectionService` の絞り込み（下の「例外」） | HTTP のつながり |
| API テスト | vitest + supertest | `createApp()` にリクエストを送り、ルート・入力の検証・認証（Cookie）・CORS・ステータス・本文の形・レスポンスにない項目が出ないこと。サービスは `vi.mock` でモックにする | バリデーションの細部（代表の 1 つだけ。細部は単体テスト）、DB |
| E2E | （手で確認。Playwright はこれから） | 画面の流れと本物の DB。他人のメモに触れないこと | — |

### 書かないテスト

- **層ごと（ルーター・サービス）にモックで確かめるテスト**：ルーターは `route()` に定義を渡すだけで、サービスも Prisma を呼ぶだけの薄い層。モックを差し込んで呼ばれ方を確かめても、モックの動きを確かめるだけになり、変更のたびに直す手間のほうが大きい

### 例外：他人のデータに触れないこと

**他人のメモを読み書き・削除できないこと**は、このアプリでいちばん守りたいルールなので、CI でも毎回確かめたい。E2E は本物の DB が要り CI では動かしにくいため、`ArticleService` と `SectionService`（と `UserService` のパスワードの変更）だけは Prisma をモックにした単体テストを書いた。

- 条件に `authorId`（トークンのユーザー）が入っているか
- 自分のものでなければ `update`・`delete` を呼ばないか（404 にする）
- 他人のメモの中・他人のセクションにメモを作れない、動かせないか
- メモを自分自身や自分の中へは動かせないか（400）

`SectionService` も対象にしたのは、セクションを消すと中のメモも消える（CASCADE）ので、他人のセクションを消せると他人のメモまで消えてしまうため。

`UserService` のパスワードの変更も、同じ理由で対象にした（今のパスワードを確かめずに変えられると、ログインしたままの画面から、ほかの人がアカウントを乗っ取れてしまう）。

## テストの一覧（計 230 件）

| ファイル | 種類 | 件数 | 主な内容 |
|---|---|---|---|
| `schemas/article.schema.test.ts` | 単体 | 44 | タイトルの長さ・空白、本文、親・セクション・並び順・移動の入力、URL の id |
| `schemas/section.schema.test.ts` | 単体 | 20 | 名前の空・空白・255 文字、並べ替えの ID（重複・0・文字列） |
| `schemas/user.schema.test.ts` | 単体 | 20 | ユーザー登録・名前の変更（メールアドレスは受け取らない）・パスワードの変更の入力 |
| `schemas/auth.schema.test.ts` | 単体 | 6 | サインインの入力 |
| `services/auth/AuthService.test.ts` | 単体 | 18 | トークンの発行・検証（改ざん・期限切れ・別のアルゴリズム）、bcrypt での照合 |
| `services/articles/ArticleService.test.ts` | 単体（例外） | 38 | 他人のメモに触れない・自分の中へ動かせない・並び順の計算 |
| `services/sections/SectionService.test.ts` | 単体（例外） | 15 | 他人のセクションに触れない・並べ替えの 409 |
| `services/users/UserService.test.ts` | 単体（例外） | 3 | 今のパスワードが正しいときだけパスワードを変え、ハッシュで保存する |
| `app.test.ts` | API | 4 | CORS（許可したオリジンだけ）、どのルートにも合わなければ 404 |
| `routes/auth/auth.router.test.ts` | API | 6 | サインイン（Cookie で返し、本文にトークンを入れない・401・400）、サインアウト |
| `routes/users/users.router.test.ts` | API | 15 | ユーザー登録（201・Cookie・409）、`GET /users/me`、名前・パスワードの変更（トークンのユーザーだけ・メールアドレスは受け取らない・400） |
| `routes/articles/articles.router.test.ts` | API | 27 | メモの API の認証・ステータス・本文の形・`/order` と `/:id` の取り違え |
| `routes/sections/sections.router.test.ts` | API | 14 | セクションの API の認証・ステータス・本文の形 |

（パスは `backend/src/` から。テストは対象のファイルの隣に置く）

## 実行の仕方

```bash
cd backend
npm test            # すべて（1〜2 秒）
npm run test:watch  # ファイルを書き換えるたびに実行
```

- テストは DB にも `.env` にも頼らない（必要な環境変数は `vitest.config.ts` でテスト用の値を入れる）。Docker を起動していなくても動く
- CI（GitHub Actions）が、PR と main への push のたびに、Lint・型チェック・ビルドと一緒に実行する

## 手で確かめたこと

画面を含む全体は、機能を足すたびにブラウザと curl で確かめた（各 PR の「確認したこと」）。

- curl：sample の Cookie で other のメモ・セクションを読む・書き換える・消すと 404 になり、データが残ること
- ブラウザ：再読み込みしてもログインが続く、`document.cookie` にトークンが出ない、自動保存・並べ替え・移動・削除が再読み込み後も残る

## これから

- **E2E（Playwright）**：サインイン → メモの作成・編集・削除 → サインアウトの流れと、`page.request` で他人のメモが 404 になることを、本物の DB で確かめる（ローカルで実行）
- **フロントの単体テスト**：`lib/memoTree.ts`（木の組み立て・移動）は画面に依存しない関数なので、単体テストを書きやすい
