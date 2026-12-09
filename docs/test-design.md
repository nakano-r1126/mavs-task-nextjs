# テスト設計書

機能ごとに「何を確かめるか（観点）」と「どのテストで確かめるか」を決める。テストの種類の分け方と理由は [testing.md](testing.md)、すべてのテストケースは [test-cases.md](test-cases.md)（テストのコードから作る）。

## 1. 対象と範囲

- 対象：[基本設計書](basic-design.md) の機能（F-01〜F-13）と、API の共通の動き
- 一番守りたいこと：**他人のメモ・セクション・画像を、読めない・書けない・消せないこと**。他人のメモ・画像は単体テスト（CI で毎回）と E2E（本物の DB）の両方で、セクションは単体テストで確かめる

## 2. テストの種類

| 種類 | 道具 | 何を確かめるか | 実行するところ | 件数 |
|---|---|---|---|---|
| 単体 | vitest | ルールの細部（入力のバリデーションの境界値・文言、トークン、他人のデータに触れないこと、外へ取りに行く先） | ローカル・CI | [test-cases.md](test-cases.md) |
| API | vitest + supertest | HTTP の動き（ルート・入力の検証・認証・Cookie・ステータス・本文の形）。サービスはモック | ローカル・CI | 同上 |
| E2E | Playwright | 画面と本物の API・DB をつないだ流れ。他人のデータに触れないことも本物の DB で | ローカル（`docker compose up` してから） | 同上 |
| 手動 | ブラウザ・curl | 自動のテストがない画面の操作（ドラッグ・ブロックのエディターなど） | ローカル | — |

## 3. テストの環境とデータ

| 種類 | 環境 | データ |
|---|---|---|
| 単体・API | Node（DB・`.env` を使わない。環境変数は `vitest.config.ts` のテスト用の値） | テストの中で作る。Prisma・置き場所・`fetch` はモック |
| E2E | Docker で動かしたアプリ（画面 :3000・API :3001・PostgreSQL）と Chromium | テストのたびに新しいユーザー（`e2e-時刻-乱数@test.com`）を API で登録する。sample などのデータは書き換えない |
| 手動 | 同上 | sample@test.com（見本のメモ）、other@test.com（他人のメモ） |

## 4. テスト観点表

記号：○ はその種類のテストで確かめている。ファイル名は、単体・API は `backend/src/` から、E2E は `e2e/tests/` から。

### 共通（API）

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| C-1 | ログインが必要な API を、Cookie なしで呼ぶ | 401 | | ○ | | `routes/*/*.router.test.ts` |
| C-2 | 決まっていないルート | 404（`{ message }`） | | ○ | | `app.test.ts` |
| C-3 | 許可していないオリジンからの呼び出し | CORS で許可しない（ブラウザが読めない） | | ○ | | `app.test.ts` |
| C-4 | レスポンスに返してはいけない項目（パスワードのハッシュなど） | 返さない（スキーマにない項目は落とす） | | ○ | | `routes/users/users.router.test.ts` |
| C-5 | 入力にスキーマにない項目（`authorId` など）を混ぜる | 使わない（トークンのユーザーで決める） | ○ | ○ | | `schemas/*.schema.test.ts`、`routes/*/*.router.test.ts` |

### F-01 ログイン・ログアウト

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 1-1 | 正しいメールアドレスとパスワードでサインイン | 200。トークンは httpOnly の Cookie で返し、本文には入れない | | ○ | ○ | `routes/auth/auth.router.test.ts`、`auth.spec.ts` |
| 1-2 | パスワードが違う | 照合が通らない（単体）。401「メールアドレスまたはパスワードが違います」（どちらが違うかは教えない）。Cookie は返さない | ○ | ○ | ○ | `services/auth/AuthService.test.ts`、`auth.router.test.ts`、`auth.spec.ts` |
| 1-3 | 入力の形式が違う（空・メールアドレスの形でない） | 400。項目ごとの日本語のメッセージ | ○ | ○ | | `schemas/auth.schema.test.ts`、`auth.router.test.ts` |
| 1-4 | トークンの改ざん・期限切れ・別のアルゴリズム | 受け付けない | ○ | | | `AuthService.test.ts` |
| 1-5 | ログインしていない状態でメモの画面を開く | サインイン画面へ移る | | | ○ | `auth.spec.ts` |
| 1-6 | 再読み込み・ログアウト | 再読み込みしてもログインが続く（`GET /users/me` で期限を延ばした Cookie を発行し直す）。ログアウトすると Cookie が消え、サインインし直せる | | ○ | ○ | `users.router.test.ts`、`auth.router.test.ts`、`auth.spec.ts` |
| 1-7 | 操作している間にログインが切れる | 「ログインの有効期限が切れました」と出してサインイン画面へ | | | ○ | `auth.spec.ts` |

### F-02 メモの一覧・削除

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 2-1 | 一覧 | 自分のメモだけを返す（条件に `authorId`） | ○ | ○ | ○ | `services/articles/ArticleService.test.ts`、`articles.router.test.ts`、`isolation.spec.ts` |
| 2-2 | 他人のメモを ID で取得・更新・削除 | 404。他人のメモは変わらない（`update`・`delete` を呼ばない） | ○ | | ○ | `ArticleService.test.ts`、`isolation.spec.ts` |
| 2-3 | 他人のメモの URL を画面で開く | 「メモが見つかりません」 | | | ○ | `isolation.spec.ts` |
| 2-4 | サイドバーの「…」→「削除」 | 確認のあと消え、一覧からなくなる | | | ○ | `memos.spec.ts` |
| 2-5 | 中にメモがあるメモを削除 | 中のメモも消える（DB の CASCADE） | | | | 手動（psql・ブラウザ） |

### F-03 メモの追加・編集

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 3-1 | タイトルの長さ・空文字 | 0〜255 文字（256 文字はエラー）。空文字でもよい。スペースだけなら空文字にする（画面では「無題」） | ○ | | | `schemas/article.schema.test.ts` |
| 3-2 | 「新しいメモ」→ 書く | 入力が止まると自動で保存され、再読み込みしても残る | | | ○ | `memos.spec.ts` |
| 3-3 | 他人のメモの中に作る | 404 | ○ | ○ | | `ArticleService.test.ts`、`articles.router.test.ts` |
| 3-4 | 本文の形 | ブロックの配列（type を持つオブジェクト）か、前の形のマークダウンの文字列だけを受け取り、ほかは 400。ブロックの中の項目（props・入れ子など）は落とさずに保存して返す。DB の本文の形が崩れていたら、エラーにせず JSON の文字列にして返す（1 件で一覧全体が止まらない） | ○ | ○ | | `schemas/article.schema.test.ts`、`articles.router.test.ts`、`ArticleService.test.ts` |

### F-04 ユーザー登録

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 4-1 | 入力のルール | ユーザー名 1〜50 文字（前後のスペースを除く）、メールアドレス 255 文字まで、パスワード 8 文字以上・72 バイトまで。違えば 400 | ○ | ○ | | `schemas/user.schema.test.ts`、`users.router.test.ts` |
| 4-2 | 登録する | 201。Cookie が発行され、そのままログインした状態になる | | ○ | ○ | `users.router.test.ts`、`auth.spec.ts` |
| 4-3 | 登録済みのメールアドレス | 409 | | ○ | | `users.router.test.ts` |
| 4-4 | パスワードの保存 | bcrypt のハッシュで保存し、照合できる | ○ | | | `AuthService.test.ts` |

### F-05 設定

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 5-1 | ユーザー名を変える | サイドバーの名前も変わる。メールアドレスは受け取らない（変わらない） | ○ | ○ | ○ | `user.schema.test.ts`、`users.router.test.ts`、`settings.spec.ts` |
| 5-2 | パスワードを変える | 今のパスワードが正しいときだけ変え、ハッシュで保存する。違えば 400（401 にしない） | ○ | ○ | | `services/users/UserService.test.ts`、`users.router.test.ts` |

### F-07・F-08 メモの中のメモ・移動・並べ替え

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 7-1 | 自分自身・自分の中のメモへ移動 | 400（親子が輪にならない） | ○ | ○ | | `ArticleService.test.ts`、`articles.router.test.ts` |
| 7-2 | 他人のメモ・ないメモへ移動 | 404 | ○ | | | `ArticleService.test.ts` |
| 8-1 | 並べ替えで送った ID が、その場所の自分のメモと一致しない | 409。何も変えない | ○ | ○ | | `ArticleService.test.ts`、`articles.router.test.ts` |
| 8-2 | 新しいメモの位置 | 同じ親の中の一番上（並び順の最小値 − 1） | ○ | | | `ArticleService.test.ts` |
| 8-3 | ドラッグで、メモを右へずらす・左へずらす・別のセクションの見出しの下へ動かす | すぐ上のメモの中へ入る・中から出る・そのセクションへ入る。保存され、再読み込みしても残る | | | ○ | `drag.spec.ts` |
| 8-3b | 子メモを「メモ」の見出しより上まで動かす → 親の下へ戻して右へずらす | 一番上の親メモになる（何も起きないことはない）→ また子メモになる | | | ○ | `drag.spec.ts` |
| 8-4 | セクションの見出しをドラッグ | セクションの並びが変わり、保存される | | | ○ | `drag.spec.ts` |
| 8-5 | キーボードで並べ替え（Space・↑・Space） | 並びが変わり、再読み込みしても残る | | | ○ | `drag.spec.ts` |
| 8-6 | 「移動」のダイアログ、Space を押したまま運ぶ | 移動・並べ替えが保存される | | | | 手動（ブラウザ） |

### F-09 セクション

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 9-1 | 名前 | 1〜255 文字。空文字・スペースだけは 400 | ○ | ○ | | `schemas/section.schema.test.ts`、`sections.router.test.ts` |
| 9-2 | 他人のセクションを変える・消す | 404（他人のセクションを消すと中のメモまで消えるため） | ○ | | | `services/sections/SectionService.test.ts` |
| 9-3 | 並べ替えで ID が一致しない | 409 | ○ | ○ | | `SectionService.test.ts`、`sections.router.test.ts` |

### F-10 検索

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 10-1 | すべてのメモから探す | タイトルに当たったメモが先。押すと開く | | | ○ | `search.spec.ts` |
| 10-2 | セクションの中だけを探す・JSON の形を表す言葉 | そのセクションの中だけ。`paragraph` などには当たらない | | | ○ | `search.spec.ts` |
| 10-3 | カタカナ・ひらがな・半角、スペース（全角でも）で区切った言葉 | 区別せずに当たり、すべての言葉を含むメモだけが出る | | | ○ | `search.spec.ts` |

### F-11 画像

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 11-1 | 画像の種類 | 中身の先頭のバイトで決める。PNG・JPEG・GIF・WebP だけ（SVG・HTML は 400） | ○ | ○ | ○ | `services/images/ImageService.test.ts`、`images.router.test.ts`、`images.spec.ts` |
| 11-2 | 大きさ | 5MB を超えたら 413（受け取る前に断る。サービスでも 400 で断る） | ○ | ○ | | `ImageService.test.ts`、`images.router.test.ts` |
| 11-3 | 他人の画像 | ID を知っていても 404 | ○ | | ○ | `ImageService.test.ts`、`images.spec.ts` |
| 11-4 | 置き場所のファイルの名前 | UUID でない名前（`../` など）は読み書きの前に断る | ○ | | | `storage/imageStorage.test.ts` |
| 11-5 | 本文に貼る | 画像が出て、開き直しても残る。本文には ID だけを保存する | | | ○ | `images.spec.ts` |

### F-12 YouTube の動画のカード

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 12-1 | 取りに行く先 | 決まった 2 か所（`www.youtube.com/oembed`・`i.ytimg.com`）だけ。転送はたどらない（SSRF を防ぐ） | ○ | | | `services/youtube/YoutubeService.test.ts` |
| 12-2 | 動画の ID の形が違う | 400。取りに行かない | ○ | ○ | | `YoutubeService.test.ts`、`youtube.router.test.ts` |
| 12-3 | ない動画・YouTube から取れない | 404・502 | ○ | ○ | | `YoutubeService.test.ts`、`youtube.router.test.ts` |

### F-14 コメント

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 14-1 | 入力のルール | 本文は 1〜2000 文字（前後の空白を除く）。`threadId` は UUID か null（渡さなければ null）。違えば 400 | ○ | ○ | | `schemas/comment.schema.test.ts`、`comments.router.test.ts` |
| 14-2 | このメモへのコメント | 書くとユーザー名・日時と一緒に本文の下に出て、再読み込みしても残る。書き直すと「編集済み」、削除すると消える | | | ○ | `comments.spec.ts` |
| 14-3 | 選択箇所へのコメント | 選んだ文字に印（書式）が付き、本文（JSONB）とコメントに同じ `threadId` が入る。再読み込みしても印が残り、押すと吹き出しで出て返信できる。最後のコメントを消すと印も消える | | | ○ | `comments.spec.ts` |
| 14-4 | 他人のメモのコメント | 一覧・作成・書き直し・削除のどれも 404。持ち主のコメントは残る | ○ | ○ | ○ | `CommentService.test.ts`、`comments.router.test.ts`、`comments.spec.ts` |
| 14-5 | 自分のコメントでない | 書き直し・削除は 404 で、変えない（ほかのメモのコメントの ID を混ぜても見つからない） | ○ | ○ | | `CommentService.test.ts`、`comments.router.test.ts` |
| 14-6 | 箇所の文字を本文から消した | そのコメントは本文の下の「本文から消えた箇所へのコメント」に出る | | | | 手動（ブラウザ） |

### F-06 ブロックのエディター・ページへのリンク

| No. | 観点 | 期待する結果 | 単体 | API | E2E | テスト |
|---|---|---|---|---|---|---|
| 6-1 | ブロック（見出し・リスト・表・色・折りたたみ・入れ子）を書く | 開き直しても元どおり | | | | 手動（ブラウザ） |
| 6-2 | ページへのリンク | リンク先の名前を変えると表示も変わる。消したメモは「削除されたメモ」 | | | | 手動（ブラウザ） |

## 5. 合格の基準

- 単体・API のテストがすべて通る（CI が PR と main への push のたびに実行し、通らなければマージしない）
- E2E がすべて通る（機能を足したとき・発表の前に、ローカルで実行する）
- 手動の観点は、機能を足した PR の「確認したこと」に結果を書く
