# テスト方針

テストの種類の分け方と、その理由。機能ごとの観点は [test-design.md](test-design.md)（テスト設計書）、すべてのテストケースは [test-cases.md](test-cases.md)。

## 考え方

テストピラミッドにならい、**種類ごとに確かめることを分け、同じことを何度も確かめない**。細かいルールは速くて安い単体テストで、つながりは API テストで、画面と DB を含む全体は E2E とブラウザで確かめる。

```mermaid
flowchart TB
  e2e["E2E（Playwright）・手での確認（少ない）<br>画面と本物の DB を含む全体"]
  api["API テスト（supertest）<br>HTTP の動き：ルート → 検証 → 認証 → Cookie → ステータス・本文の形"]
  unit["単体テスト（vitest）<br>ルールの細部：入力のバリデーション・トークン・他人のデータに触れないこと"]
  e2e --- api --- unit
```

| 種類 | 道具 | 確かめること | 確かめないこと |
|---|---|---|---|
| 単体テスト | vitest | zod のスキーマ（境界値・空白・日本語の文言・受け取らない項目）、`AuthService`（トークンの発行・検証・期限）、画像の置き場所（`imageStorage`）、`ArticleService`・`SectionService`・`UserService`・`ImageService`・`YoutubeService`（下の「例外」） | HTTP のつながり |
| API テスト | vitest + supertest | `createApp()` にリクエストを送り、ルート・入力の検証・認証（Cookie）・CORS・ステータス・本文の形・レスポンスにない項目が出ないこと。サービスは `vi.mock` でモックにする | バリデーションの細部（代表の 1 つだけ。細部は単体テスト）、DB |
| E2E | Playwright（`e2e/`） | 本物のブラウザ・API・DB をつないだ画面の流れ（登録・サインイン・ログアウト・期限切れ、メモの作成・自動保存・削除、検索、画像、設定）と、他人のメモ・画像に触れないこと | 入力のルールの細部・エラーの文言（単体テスト）、どの画面の操作も（数を絞る） |

### 書かないテスト

- **層ごと（ルーター・サービス）にモックで確かめるテスト**：ルーターは `route()` に定義を渡すだけで、サービスも Prisma を呼ぶだけの薄い層。モックを差し込んで呼ばれ方を確かめても、モックの動きを確かめるだけになり、変更のたびに直す手間のほうが大きい

### 例外：他人のデータに触れないこと

**他人のメモを読み書き・削除できないこと**は、このアプリでいちばん守りたいルールなので、CI でも毎回確かめたい。E2E でも確かめているが、E2E はアプリと DB の起動が要り CI では動かしにくいため、`ArticleService` と `SectionService`（と `UserService` のパスワードの変更、`ImageService`、`YoutubeService`）だけは、Prisma（`YoutubeService` は `fetch`）をモックにした単体テストを書いた。

- 条件に `authorId`（トークンのユーザー）が入っているか
- 自分のものでなければ `update`・`delete` を呼ばないか（404 にする）
- 他人のメモの中・他人のセクションにメモを作れない、動かせないか
- メモを自分自身や自分の中へは動かせないか（400）

`SectionService` も対象にしたのは、セクションを消すと中のメモも消える（CASCADE）ので、他人のセクションを消せると他人のメモまで消えてしまうため。

`ImageService` も対象にした（他人の画像を見られないことは、他人のメモと同じルール）。`YoutubeService` も対象にした。サーバーが外へ取りに行く先が決まった場所だけであることは、SSRF を防ぐいちばん大事なルールなので、`fetch` をモックにして確かめる（本物の YouTube には取りに行かない）。

`UserService` のパスワードの変更も、同じ理由で対象にした（今のパスワードを確かめずに変えられると、ログインしたままの画面から、ほかの人がアカウントを乗っ取れてしまう）。

## テストの一覧（計 292 件）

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
| `services/youtube/YoutubeService.test.ts` | 単体（例外） | 19 | 取りに行く先が決まった 2 か所だけ・転送をたどらない、ID の形が違えば取りに行かない、大きすぎる・形が違う・JPEG でない返事、覚えておく |
| `services/images/ImageService.test.ts` | 単体（例外） | 19 | 他人の画像を見られない、中身の先頭のバイトで種類を決める（SVG・HTML は受け付けない）、空・5MB 超は 400、DB に入れられなければ置いたファイルを消す、使われていない古い画像と DB に行がないファイルだけを掃除する |
| `storage/imageStorage.test.ts` | 単体 | 8 | 置く・読む・消す、一覧（UUID の名前のファイルだけ）、上書きしない、UUID でないキー（`../` など）は読み書きの前に断る |
| `app.test.ts` | API | 4 | CORS（許可したオリジンだけ）、どのルートにも合わなければ 404 |
| `routes/auth/auth.router.test.ts` | API | 6 | サインイン（Cookie で返し、本文にトークンを入れない・401・400）、サインアウト |
| `routes/users/users.router.test.ts` | API | 15 | ユーザー登録（201・Cookie・409）、`GET /users/me`、名前・パスワードの変更（トークンのユーザーだけ・メールアドレスは受け取らない・400） |
| `routes/articles/articles.router.test.ts` | API | 27 | メモの API の認証・ステータス・本文の形・`/order` と `/:id` の取り違え |
| `routes/sections/sections.router.test.ts` | API | 14 | セクションの API の認証・ステータス・本文の形 |
| `routes/images/images.router.test.ts` | API | 11 | 画像の API の認証、画像のバイト列のまま受け取る、画像でない Content-Type は 400、5MB 超は 413、返すときの種類とヘッダー（キャッシュ・同じサイトだけ・nosniff） |
| `routes/youtube/youtube.router.test.ts` | API | 5 | 動画の API の認証・ID の形・本文の形・404 と 502 |

（パスは `backend/src/` から。テストは対象のファイルの隣に置く）

## E2E テスト（Playwright）

| ファイル | 件数 | 主な内容 |
|---|---|---|
| `tests/auth.spec.ts` | 4 | ログインしていなければサインイン画面へ、登録 → ログアウト → サインイン → 再読み込みしてもログインが続く、メモを開いている間にログインが切れたら「期限が切れました」と出してサインイン画面へ、パスワードが違えばエラー |
| `tests/memos.spec.ts` | 2 | 新しいメモを作って書くと自動で保存され、再読み込みしても残る、サイドバーから削除すると一覧から消える |
| `tests/isolation.spec.ts` | 1 | ほかのユーザーのメモは、API に直接送っても（取得・更新・削除）404、画面で URL を開いても「見つかりません」、持ち主のメモは残る |
| `tests/search.spec.ts` | 3 | カタカナ・ひらがな・半角のカタカナを区別せずに探せて、当たったところは元の文字のまま色が付く、空白（全角でも）で区切るとすべての言葉を含むメモだけが出る、すべてのメモから探すとタイトルに当たったメモが先に出て、押すと開く・Esc で木に戻る、見出しのメニューからセクションの中だけを探せる、本文の JSON の形を表す言葉（`paragraph`・`red`）には当たらない |
| `tests/images.spec.ts` | 3 | 「/」→「画像」で上げた画像が出て、開き直しても残る（本文には ID だけ）、画像でないファイル（中身が SVG）は上げられない、ほかのユーザーの画像は ID を知っていても 404 |
| `tests/settings.spec.ts` | 1 | ユーザー名を変えるとサイドバーにも出る、メールアドレスは表示だけ |

（パスは `e2e/` から）

- **既存のデータを使わない**：テストのたびに、新しいユーザー（`e2e-時刻-乱数@test.com`）を API で登録して使う。sample などのメモを書き換えないので、何度実行しても同じ結果になる（そのかわり、ローカルの DB に E2E のユーザーが増えていく。消すときは `docker compose down -v`）
- **画面の流れを確かめるテスト以外は、準備を API で行う**：登録の画面は `auth.spec.ts` だけで通し、ほかは API で登録してから始める（速く、目的のところだけを確かめる）
- **他人のメモのテストは、ブラウザの状態（Cookie）を 2 つに分ける**：持ち主とほかの人を別々のコンテキストにし、ほかの人の Cookie で API に直接送る（画面にボタンがなくても、URL や API を直接たたかれることを想定する）
- **開発用のサーバーの遅さで落ちないように**：`global-setup.ts` が、テストの前に画面を 1 回ずつ開いてコンパイルを済ませる。1 つずつ順番に実行する
- **CI では動かさない**：アプリと DB を起動する必要があるため、ローカルで実行する（CI に入れるなら、GitHub Actions で Docker Compose を起動する）

## 実行の仕方

```bash
cd backend
npm test            # すべて（1〜2 秒）
npm run test:watch  # ファイルを書き換えるたびに実行
```

- テストは DB にも `.env` にも頼らない（必要な環境変数は `vitest.config.ts` でテスト用の値を入れる）。Docker を起動していなくても動く
- CI（GitHub Actions）が、PR と main への push のたびに、Lint・型チェック・ビルドと一緒に実行する

E2E（アプリを `docker compose up` で起動してから）：

```bash
cd e2e
npm install && npm run install:browser   # 初めてだけ
npm test                                 # 14 件、1 分ほど
npm run report                           # 結果を HTML で開く（テストごとに、最後の画面のスクリーンショットと、操作を再生できる記録（トレース）も見られる）
```

## 手で確かめたこと

画面を含む全体は、機能を足すたびにブラウザと curl で確かめた（各 PR の「確認したこと」）。

- curl：sample の Cookie で other のメモ・セクションを読む・書き換える・消すと 404 になり、データが残ること
- ブラウザ：再読み込みしてもログインが続く、`document.cookie` にトークンが出ない、自動保存・並べ替え・移動・削除が再読み込み後も残る

## これから

- **E2E を CI で動かす**：GitHub Actions で Docker Compose を起動して実行する
- **E2E を増やす**：並べ替え（ドラッグ）・入れ子・セクション・ページへのリンクの流れ
- **フロントの単体テスト**：`lib/memoTree.ts`（木の組み立て・移動）は画面に依存しない関数なので、単体テストを書きやすい
