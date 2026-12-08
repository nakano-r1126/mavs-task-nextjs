# テストケース一覧

<!-- このファイルは e2e の npm run pdf が、テストのコードから作る。手で直さない -->

テストのコードから作った一覧（観点は [test-design.md](test-design.md)）。単体・API は 292 件（`backend/src/` から）、E2E は 14 件（`e2e/tests/` から）。

## 単体・API テスト（vitest）

### `app.test.ts`（API・4 件）

| No. | テストケース |
|---|---|
| 1 | CORS › 許可したフロント（FRONTEND_ORIGIN）には、Cookie 付きで読んでよいと返す |
| 2 | CORS › 他のオリジンには、そのオリジンを許可しない（ブラウザがレスポンスを読ませない） |
| 3 | CORS › プリフライト（PUT の前の確認）にも、許可したフロントだけを返す |
| 4 | どのルートにも一致しないリクエスト › 404 と { message } を返す |

### `routes/articles/articles.router.test.ts`（API・27 件）

| No. | テストケース |
|---|---|
| 5 | 認証 › Cookie がなければ get /articles は 401 で、サービスを呼ばない |
| 6 | 認証 › Cookie がなければ get /articles/5 は 401 で、サービスを呼ばない |
| 7 | 認証 › Cookie がなければ post /articles は 401 で、サービスを呼ばない |
| 8 | 認証 › Cookie がなければ put /articles/5 は 401 で、サービスを呼ばない |
| 9 | 認証 › Cookie がなければ put /articles/order は 401 で、サービスを呼ばない |
| 10 | 認証 › Cookie がなければ put /articles/5/move は 401 で、サービスを呼ばない |
| 11 | 認証 › Cookie がなければ delete /articles/5 は 401 で、サービスを呼ばない |
| 12 | GET /articles › トークンのユーザーで一覧を取り、{ items: [...] } で返す |
| 13 | GET /articles › authorId など、スキーマにない項目は返さない |
| 14 | GET /articles/:id › URL の id を数値にしてサービスに渡す |
| 15 | GET /articles/:id › id が数値でなければ 400 で、サービスを呼ばない |
| 16 | GET /articles/:id › サービスが「見つからない」を投げたら 404（他人のメモも同じ） |
| 17 | GET /articles/:id › 想定外のエラーは 500 で、中身は返さない |
| 18 | POST /articles › 作成すると 201 で、タイトルの前後の空白を除いてサービスに渡す |
| 19 | POST /articles › authorId を送っても受け取らない（作者はトークンのユーザー） |
| 20 | POST /articles › タイトルが空でも作れる（「新しいメモ」を押した瞬間に作るため） |
| 21 | POST /articles › 親のメモを指定すると、その ID をサービスに渡す。親が見つからない（他人のメモ）なら 404 |
| 22 | POST /articles › タイトルが 255 文字を超えたら 400 と issues を返し、サービスを呼ばない |
| 23 | PUT /articles/:id › id と入力をサービスに渡し、更新したメモを返す |
| 24 | DELETE /articles/:id › id をサービスに渡し、消したメモを返す |
| 25 | DELETE /articles/:id › サービスが「見つからない」を投げたら 404 |
| 26 | PUT /articles/order › ID の並びをサービスに渡し、並べ替えたあとの一覧を { items: [...] } で返す（/:id の更新と取り違えない） |
| 27 | PUT /articles/order › 同じ ID が 2 回入っていたら 400 で、サービスを呼ばない |
| 28 | PUT /articles/order › サービスが「一覧が最新でない」を投げたら 409（他人のメモが混ざっていても同じ） |
| 29 | PUT /articles/:id/move › id・親・位置をサービスに渡し、移動したあとの一覧を { items: [...] } で返す |
| 30 | PUT /articles/:id/move › 親がなければ 400 で、サービスを呼ばない |
| 31 | PUT /articles/:id/move › サービスが「自分の中へは動かせない」を投げたら 400 で、その理由を返す |

### `routes/auth/auth.router.test.ts`（API・6 件）

| No. | テストケース |
|---|---|
| 32 | POST /auth/signin › 成功すると 200 でユーザーを返し、トークンは httpOnly の Cookie で返す（本文には入れない） |
| 33 | POST /auth/signin › 入力したメールアドレスとパスワードで照合する |
| 34 | POST /auth/signin › 照合できなければ 401（どちらが違うかは教えない）。Cookie は返さない |
| 35 | POST /auth/signin › 入力の形式が違えば 400 と issues を返し、照合しない |
| 36 | POST /auth/signin › 本文が JSON として読めなければ 400 |
| 37 | POST /auth/signout › トークンの Cookie を消す（ログインしていなくても呼べる） |

### `routes/images/images.router.test.ts`（API・11 件）

| No. | テストケース |
|---|---|
| 38 | POST /images › Cookie がなければ 401 で、受け取らない |
| 39 | POST /images › 画像のバイト列をそのままサービスに渡し、201 で情報を返す |
| 40 | POST /images › Content-Type が受け付ける画像でない（application/json）なら 400 で、サービスを呼ばない |
| 41 | POST /images › Content-Type が受け付ける画像でない（image/svg+xml）なら 400 で、サービスを呼ばない |
| 42 | POST /images › Content-Type が受け付ける画像でない（text/html）なら 400 で、サービスを呼ばない |
| 43 | POST /images › 5MB を超えたら 413 で、サービスを呼ばない |
| 44 | POST /images › サービスの 400（中身が画像でない）を返す |
| 45 | GET /images/:id › Cookie がなければ 401 |
| 46 | GET /images/:id › 画像そのものを、その種類で返す。共有のキャッシュに置かせず、同じサイトの画面からだけ読める |
| 47 | GET /images/:id › ID が UUID でなければ 400 で、サービスを呼ばない |
| 48 | GET /images/:id › 他人の画像・ない画像は 404（JSON のエラー） |

### `routes/sections/sections.router.test.ts`（API・14 件）

| No. | テストケース |
|---|---|
| 49 | 認証 › Cookie がなければ get /sections は 401 で、サービスを呼ばない |
| 50 | 認証 › Cookie がなければ post /sections は 401 で、サービスを呼ばない |
| 51 | 認証 › Cookie がなければ put /sections/2 は 401 で、サービスを呼ばない |
| 52 | 認証 › Cookie がなければ put /sections/order は 401 で、サービスを呼ばない |
| 53 | 認証 › Cookie がなければ delete /sections/2 は 401 で、サービスを呼ばない |
| 54 | GET /sections › トークンのユーザーで一覧を取り、{ items: [...] } で返す。スキーマにない項目は返さない |
| 55 | POST /sections › 作成すると 201 で、名前の前後の空白を除いてサービスに渡す |
| 56 | POST /sections › 名前が空なら 400 と issues を返し、サービスを呼ばない（バリデーションの代表。細部はスキーマの単体テスト） |
| 57 | PUT /sections/:id › id と名前をサービスに渡し、変更したセクションを返す |
| 58 | PUT /sections/:id › サービスが「見つからない」を投げたら 404（他人のセクションも同じ） |
| 59 | PUT /sections/order › ID の並びをサービスに渡し、並べ替えたあとの一覧を返す（/:id の名前の変更と取り違えない） |
| 60 | PUT /sections/order › サービスが「一覧が最新でない」を投げたら 409 |
| 61 | DELETE /sections/:id › id をサービスに渡し、消したセクションを返す |
| 62 | DELETE /sections/:id › サービスが「見つからない」を投げたら 404 |

### `routes/users/users.router.test.ts`（API・15 件）

| No. | テストケース |
|---|---|
| 63 | POST /users › 登録すると 201 でユーザーを返し、そのままログインした状態の Cookie を発行する |
| 64 | POST /users › パスワードなど、スキーマにない項目は返さない |
| 65 | POST /users › メールアドレスが登録済みなら 409 で、Cookie は発行しない |
| 66 | POST /users › 入力の形式が違えば 400 と issues を返し、登録しない |
| 67 | GET /users/me › Cookie がなければ 401 |
| 68 | GET /users/me › Cookie のトークンが不正なら 401 |
| 69 | GET /users/me › 前の方式（Authorization ヘッダー）では受け付けない |
| 70 | GET /users/me › 正しい Cookie なら、トークンのユーザーを返し、期限を延ばした Cookie を発行し直す |
| 71 | GET /users/me › パスワードなど、スキーマにない項目は返さない |
| 72 | GET /users/me › トークンが有効でも、ユーザーが消えていれば 401 |
| 73 | PUT /users/me › Cookie がなければ 401 で、変えない |
| 74 | PUT /users/me › トークンのユーザー ID と入力をサービスに渡し、変えたユーザーを返す（パスワードは返さない） |
| 75 | PUT /users/me/password › Cookie がなければ 401 で、変えない |
| 76 | PUT /users/me/password › トークンのユーザー ID と入力をサービスに渡し、ユーザーを返す（パスワードは返さない） |
| 77 | PUT /users/me/password › 今のパスワードが違えば 400 で、どの項目かを issues で返す（401 にはしない） |

### `routes/youtube/youtube.router.test.ts`（API・5 件）

| No. | テストケース |
|---|---|
| 78 | GET /youtube/videos/:videoId › Cookie がなければ 401 で、YouTube へ取りに行かない |
| 79 | GET /youtube/videos/:videoId › 動画の情報を返す。スキーマにない項目は返さない |
| 80 | GET /youtube/videos/:videoId › ID の形が違えば 400 で、YouTube へ取りに行かない（細かい形は YoutubeService.test.ts） |
| 81 | GET /youtube/videos/:videoId › サービスの例外を 404 にする |
| 82 | GET /youtube/videos/:videoId › サービスの例外を 502 にする |

### `schemas/article.schema.test.ts`（単体・44 件）

| No. | テストケース |
|---|---|
| 83 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルと本文があれば通る |
| 84 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルの前後の空白は取り除く |
| 85 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文は空でもよい |
| 86 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文（ブロックの JSON の文字列）は、空白も含めて手を加えずに受け取る |
| 87 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルが「空」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 88 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルが「空白だけ」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 89 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルは 255 文字まで通り、256 文字ならエラー |
| 90 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルや本文がない・文字列でないならエラー |
| 91 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › id や authorId を送っても受け取らない（クライアントに決めさせない） |
| 92 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルと本文があれば通る |
| 93 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルの前後の空白は取り除く |
| 94 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文は空でもよい |
| 95 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文（ブロックの JSON の文字列）は、空白も含めて手を加えずに受け取る |
| 96 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルが「空」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 97 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルが「空白だけ」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 98 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルは 255 文字まで通り、256 文字ならエラー |
| 99 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルや本文がない・文字列でないならエラー |
| 100 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › id や authorId を送っても受け取らない（クライアントに決めさせない） |
| 101 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成では親のメモを指定できる。指定しなければ一番上の階層（null） |
| 102 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が 0 ならエラー |
| 103 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が -1 ならエラー |
| 104 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が 1.5 ならエラー |
| 105 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が 5 ならエラー |
| 106 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 更新では親のメモを受け取らない（移動は別の API） |
| 107 | URL の /:id のバリデーション（ArticleParams） › 数字の文字列を数値にする |
| 108 | URL の /:id のバリデーション（ArticleParams） › "abc" はエラー |
| 109 | URL の /:id のバリデーション（ArticleParams） › "0" はエラー |
| 110 | URL の /:id のバリデーション（ArticleParams） › "-1" はエラー |
| 111 | URL の /:id のバリデーション（ArticleParams） › "1.5" はエラー |
| 112 | URL の /:id のバリデーション（ArticleParams） › "" はエラー |
| 113 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID の配列なら通る（空でもよい：メモが 1 件もないとき）。親を指定しなければ一番上の階層（null） |
| 114 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › 同じ ID が 2 回入っていたらエラー |
| 115 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 0 ならエラー |
| 116 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 負の数 ならエラー |
| 117 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 小数 ならエラー |
| 118 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 文字列 ならエラー |
| 119 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ids がない・配列でないならエラー |
| 120 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › 1000 件までは通り、1001 件ならエラー |
| 121 | 移動の入力のバリデーション（MoveArticleBody） › 親（null なら一番上の階層）と位置なら通る。位置を指定しなければ 0（一番上） |
| 122 | 移動の入力のバリデーション（MoveArticleBody） › 親は省略できない（一番上の階層へ動かすときも null を送る。送り忘れで一番上に動かないように） |
| 123 | 移動の入力のバリデーション（MoveArticleBody） › 親の ID が 0 ならエラー |
| 124 | 移動の入力のバリデーション（MoveArticleBody） › セクションの ID が 0 ならエラー |
| 125 | 移動の入力のバリデーション（MoveArticleBody） › 位置が負の数 ならエラー |
| 126 | 移動の入力のバリデーション（MoveArticleBody） › 位置が小数 ならエラー |

### `schemas/auth.schema.test.ts`（単体・6 件）

| No. | テストケース |
|---|---|
| 127 | サインインの入力のバリデーション（SigninBody） › メールアドレスとパスワードがあれば通る |
| 128 | サインインの入力のバリデーション（SigninBody） › メールアドレスが "sample" ならエラー |
| 129 | サインインの入力のバリデーション（SigninBody） › メールアドレスが "sample@" ならエラー |
| 130 | サインインの入力のバリデーション（SigninBody） › メールアドレスが "@test.com" ならエラー |
| 131 | サインインの入力のバリデーション（SigninBody） › メールアドレスが空なら「入力してください」 |
| 132 | サインインの入力のバリデーション（SigninBody） › パスワードが空ならエラー |

### `schemas/section.schema.test.ts`（単体・20 件）

| No. | テストケース |
|---|---|
| 133 | CreateSectionBody › 名前があれば通る。前後の空白は取り除く |
| 134 | CreateSectionBody › 名前が「空」ならエラー（見出しが見分けられないため） |
| 135 | CreateSectionBody › 名前が「空白だけ」ならエラー（見出しが見分けられないため） |
| 136 | CreateSectionBody › 名前は 255 文字まで |
| 137 | CreateSectionBody › 名前がない・文字列でないならエラー |
| 138 | CreateSectionBody › id や authorId を送っても受け取らない |
| 139 | UpdateSectionBody › 名前があれば通る。前後の空白は取り除く |
| 140 | UpdateSectionBody › 名前が「空」ならエラー（見出しが見分けられないため） |
| 141 | UpdateSectionBody › 名前が「空白だけ」ならエラー（見出しが見分けられないため） |
| 142 | UpdateSectionBody › 名前は 255 文字まで |
| 143 | UpdateSectionBody › 名前がない・文字列でないならエラー |
| 144 | UpdateSectionBody › id や authorId を送っても受け取らない |
| 145 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › ID の配列なら通る（空でもよい：セクションが 1 つもないとき） |
| 146 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › 「同じ ID が 2 回」ならエラー |
| 147 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › 「ID が 0」ならエラー |
| 148 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › 「ID が文字列」ならエラー |
| 149 | URL の id（SectionParams） › 数字の文字列を数値にする |
| 150 | URL の id（SectionParams） › 0 ならエラー |
| 151 | URL の id（SectionParams） › abc ならエラー |
| 152 | URL の id（SectionParams） › 1.5 ならエラー |

### `schemas/user.schema.test.ts`（単体・20 件）

| No. | テストケース |
|---|---|
| 153 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名・メールアドレス・パスワードがあれば通る |
| 154 | ユーザー登録の入力のバリデーション（CreateUserBody） › id を送っても受け取らない（クライアントに決めさせない） |
| 155 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 前後の空白は取り除く |
| 156 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 「空」ならエラー |
| 157 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 「空白だけ」ならエラー |
| 158 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 50 文字まで通り、51 文字ならエラー |
| 159 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › "new" ならエラー |
| 160 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › "new@" ならエラー |
| 161 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › 空・送られていないときは「入力してください」 |
| 162 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › 255 文字を超えたらエラー |
| 163 | ユーザー登録の入力のバリデーション（CreateUserBody） › パスワード › 8 文字なら通り、7 文字ならエラー |
| 164 | ユーザー登録の入力のバリデーション（CreateUserBody） › パスワード › 半角 72 文字（72 バイト）まで通り、73 文字ならエラー |
| 165 | ユーザー登録の入力のバリデーション（CreateUserBody） › パスワード › 全角は 1 文字 3 バイトなので、24 文字まで通り、25 文字ならエラー |
| 166 | ユーザー名の変更の入力のバリデーション（UpdateProfileBody） › ユーザー名があれば通る。前後の空白は取り除く |
| 167 | ユーザー名の変更の入力のバリデーション（UpdateProfileBody） › id・メールアドレス・パスワードを送っても受け取らない（メールアドレスは変えない。パスワードは別の API で変える） |
| 168 | ユーザー名の変更の入力のバリデーション（UpdateProfileBody） › ルールは登録と同じ（空の名前はエラー） |
| 169 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 今のパスワードと新しいパスワードがあれば通る |
| 170 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 今のパスワードは、登録のルール（8 文字以上）で確かめ直さない（照合するだけ） |
| 171 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 今のパスワードが空ならエラー |
| 172 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 新しいパスワードのルールは登録と同じ（8 文字以上・72 バイト以内） |

### `services/articles/ArticleService.test.ts`（単体・38 件）

| No. | テストケース |
|---|---|
| 173 | 一覧（list） › トークンのユーザーのメモだけを、並び順（同じなら作成日時の新しい順）に取る |
| 174 | 一覧（list） › authorId は返さず、日時は ISO 形式の文字列にする |
| 175 | 1 件取得（get） › id とトークンのユーザーの両方で探す |
| 176 | 1 件取得（get） › 見つからない（他人のメモ・存在しないメモ）なら 404 |
| 177 | 作成（create） › 作者はトークンのユーザーにし、同じ親の中の一番上（並び順の一番小さい値より 1 小さい）に置く |
| 178 | 作成（create） › 同じ親の中にメモがまだなければ、並び順は 0 |
| 179 | 作成（create） › 親を渡したら、親が自分のメモであることを確かめてから、その中に作る |
| 180 | 作成（create） › セクションを渡したら、自分のセクションであることを確かめてから、その一番上に作る |
| 181 | 作成（create） › セクションが他人のもの・ないものなら 404 で、作らない |
| 182 | 作成（create） › 親が他人のメモなら 404 で、作らない（他人のメモの中に入り込めない） |
| 183 | 更新（update） › 自分のメモであることを確かめてから、タイトルと本文を置き換える |
| 184 | 更新（update） › 他人のメモなら 404 で、update を呼ばない（書き換わらない） |
| 185 | 並べ替え（reorder） › トークンのユーザーの、その親の中のメモだけを見て、並び順が変わるメモだけを書き換える（更新日時は変えない） |
| 186 | 並べ替え（reorder） › 並び順が変わらないメモは書き換えない |
| 187 | 並べ替え（reorder） › 一番上の階層ならセクションごと、中のメモならセクションに関係なく（null）親で絞り込む |
| 188 | 並べ替え（reorder） › 他人のメモ（id 9）が混ざっている なら 409 で、何も書き換えない |
| 189 | 並べ替え（reorder） › 一部だけ なら 409 で、何も書き換えない |
| 190 | 並べ替え（reorder） › 自分のメモより多い（別のタブで消したメモ・別の親のメモが残っている） なら 409 で、何も書き換えない |
| 191 | 移動（move） › トークンのユーザーのメモだけを見て、動かした先の位置に差し込み、変わるメモだけを書き換える（更新日時は変えない） |
| 192 | 移動（move） › 並び順が同じでも、親が変わるなら書き換える |
| 193 | 移動（move） › セクションへ動かすときは、自分のセクションであることを確かめ、そのセクションの兄弟の間に差し込む |
| 194 | 移動（move） › セクションのメモを、ほかのメモの中へ動かすと、セクションを持たなくなる（親についていく） |
| 195 | 移動（move） › 移動先のセクションが他人のもの・ないものなら 404 で、何も書き換えない |
| 196 | 移動（move） › 位置が子の数より大きければ、一番下に置く |
| 197 | 移動（move） › 動かすメモが他人のメモ（id 9） なら 404 で、何も書き換えない |
| 198 | 移動（move） › 移動先が他人のメモ（id 9） なら 404 で、何も書き換えない |
| 199 | 移動（move） › 自分自身の中 へは動かせない（400）で、何も書き換えない |
| 200 | 移動（move） › 子（2）の中 へは動かせない（400）で、何も書き換えない |
| 201 | 移動（move） › 孫（3）の中 へは動かせない（400）で、何も書き換えない |
| 202 | 削除（delete） › 自分のメモであることを確かめてから消し、消したメモを返す |
| 203 | 削除（delete） › 他人のメモなら 404 で、delete を呼ばない（消えない） |
| 204 | トークンの中身がない › 「一覧」は 401 で、DB に触らない |
| 205 | トークンの中身がない › 「1 件取得」は 401 で、DB に触らない |
| 206 | トークンの中身がない › 「作成」は 401 で、DB に触らない |
| 207 | トークンの中身がない › 「更新」は 401 で、DB に触らない |
| 208 | トークンの中身がない › 「削除」は 401 で、DB に触らない |
| 209 | トークンの中身がない › 「並べ替え」は 401 で、DB に触らない |
| 210 | トークンの中身がない › 「移動」は 401 で、DB に触らない |

### `services/auth/AuthService.test.ts`（単体・18 件）

| No. | テストケース |
|---|---|
| 211 | AuthService › createToken / checkToken › 発行したトークンを検証すると、同じユーザー ID が取り出せる |
| 212 | AuthService › createToken / checkToken › トークンの中身はユーザー ID（sub）だけで、メールアドレスなどは入らない |
| 213 | AuthService › createToken / checkToken › 有効期限は TOKEN_EXPIRES_IN（テストでは 3600 秒） |
| 214 | AuthService › createToken / checkToken › 有効期限を過ぎたトークンは受け付けない |
| 215 | AuthService › createToken / checkToken › 有効期限の直前なら受け付ける |
| 216 | AuthService › checkToken が受け付けないトークン › 空文字（Cookie がない） |
| 217 | AuthService › checkToken が受け付けないトークン › 中身を書き換えたトークン（署名が合わない） |
| 218 | AuthService › checkToken が受け付けないトークン › 別の鍵で署名したトークン |
| 219 | AuthService › checkToken が受け付けないトークン › 署名なし（alg: none）のトークン |
| 220 | AuthService › checkToken が受け付けないトークン › HS256 以外のアルゴリズムで署名したトークン |
| 221 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub がない |
| 222 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が数値でない |
| 223 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が 0 |
| 224 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が負の数 |
| 225 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が小数 |
| 226 | AuthService › hashPassword / verifyPassword › ハッシュは bcrypt の形式で、元のパスワードは含まない |
| 227 | AuthService › hashPassword / verifyPassword › 同じパスワードでも、ソルトが違うので毎回違うハッシュになる |
| 228 | AuthService › hashPassword / verifyPassword › 正しいパスワードなら true、違えば false |

### `services/images/ImageService.test.ts`（単体・19 件）

| No. | テストケース |
|---|---|
| 229 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/png |
| 230 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/jpeg |
| 231 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/gif |
| 232 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/webp |
| 233 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：SVG（中にスクリプトを書ける） |
| 234 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：HTML |
| 235 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：途中で切れた PNG |
| 236 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：RIFF だが WebP でない（WAV） |
| 237 | 上げる（upload） › サーバーが作った UUID の名前で中身を置き、DB にトークンのユーザーの画像として情報を入れる |
| 238 | 上げる（upload） › 空 なら 400 で、置かない・DB に入れない |
| 239 | 上げる（upload） › 画像でない（SVG） なら 400 で、置かない・DB に入れない |
| 240 | 上げる（upload） › 5MB を超えたら 400 |
| 241 | 上げる（upload） › DB に入れられなかったら、置いたファイルを消す |
| 242 | 見る（read） › トークンのユーザーの画像だけを探し、中身と種類を返す |
| 243 | 見る（read） › 他人の画像・ない画像（条件に合う行がない）なら 404 で、中身を読まない |
| 244 | 見る（read） › DB にあっても、中身のファイルがなければ 404 |
| 245 | 使われていない画像の掃除（cleanupUnused） › どの本文にも出てこない、1 日以上前の画像だけを、DB の行とファイルから消す |
| 246 | 使われていない画像の掃除（cleanupUnused） › 消すものがなければ、何も消さない |
| 247 | 使われていない画像の掃除（cleanupUnused） › DB に行がないファイル（ユーザーを消したときに残ったものなど）も消す |

### `services/sections/SectionService.test.ts`（単体・15 件）

| No. | テストケース |
|---|---|
| 248 | 一覧（list） › トークンのユーザーのセクションだけを、並び順（同じなら作った順）に取る。authorId と並び順は返さない |
| 249 | 作成（create） › 作者はトークンのユーザーにし、一番下（並び順の一番大きい値より 1 大きい）に置く |
| 250 | 作成（create） › セクションがまだなければ、並び順は 0 |
| 251 | 名前の変更（update） › 自分のセクションであることを確かめてから、名前を変える |
| 252 | 名前の変更（update） › 他人のセクションなら 404 で、update を呼ばない |
| 253 | 並べ替え（reorder） › トークンのユーザーのセクションだけを見て、並び順が変わるものだけを書き換える（更新日時は変えない） |
| 254 | 並べ替え（reorder） › 他人のセクション（id 9）が混ざっている なら 409 で、何も書き換えない |
| 255 | 並べ替え（reorder） › 一部だけ なら 409 で、何も書き換えない |
| 256 | 削除（delete） › 自分のセクションであることを確かめてから消し、消したセクションを返す |
| 257 | 削除（delete） › 他人のセクションなら 404 で、delete を呼ばない（他人のメモも消えない） |
| 258 | トークンの中身がない › 「一覧」は 401 で、DB に触らない |
| 259 | トークンの中身がない › 「作成」は 401 で、DB に触らない |
| 260 | トークンの中身がない › 「名前の変更」は 401 で、DB に触らない |
| 261 | トークンの中身がない › 「並べ替え」は 401 で、DB に触らない |
| 262 | トークンの中身がない › 「削除」は 401 で、DB に触らない |

### `services/users/UserService.test.ts`（単体・3 件）

| No. | テストケース |
|---|---|
| 263 | パスワードの変更（changePassword） › 今のパスワードが正しければ、トークンのユーザーのパスワードを、新しいパスワードのハッシュに変える |
| 264 | パスワードの変更（changePassword） › 今のパスワードが違えば 400 で、パスワードを変えない |
| 265 | パスワードの変更（changePassword） › ユーザーが消えていれば 401 で、何も変えない |

### `services/youtube/YoutubeService.test.ts`（単体・19 件）

| No. | テストケース |
|---|---|
| 266 | 取りに行く先 › 決まった 2 か所（www.youtube.com の oEmbed と i.ytimg.com）だけへ、転送をたどらずに取りに行く |
| 267 | 取りに行く先 › ID の形が違えば（abc）400 で、どこへも取りに行かない |
| 268 | 取りに行く先 › ID の形が違えば（dQw4w9WgXcQx）400 で、どこへも取りに行かない |
| 269 | 取りに行く先 › ID の形が違えば（dQw4w9WgX/Q）400 で、どこへも取りに行かない |
| 270 | 取りに行く先 › ID の形が違えば（../../etc/p）400 で、どこへも取りに行かない |
| 271 | 取りに行く先 › ID の形が違えば（localhost:5）400 で、どこへも取りに行かない |
| 272 | 返す中身 › タイトル・チャンネルの名前と、サムネイルを data: URL にして返す |
| 273 | 返す中身 › タイトルの制御文字を消し、長すぎるものは切る |
| 274 | 返す中身 › サムネイルが JPEG でない（HTML・SVG など）なら、サムネイルは null（カードは出す） |
| 275 | 返す中身 › サムネイルが取れなくても、サムネイルを null にしてカードは出す |
| 276 | 返す中身 › 同じ動画は覚えておき、2 回目は YouTube へ取りに行かない |
| 277 | うまく取れないとき › oEmbed が 400（ない・非公開の動画）なら 404 |
| 278 | うまく取れないとき › oEmbed が 401（ない・非公開の動画）なら 404 |
| 279 | うまく取れないとき › oEmbed が 403（ない・非公開の動画）なら 404 |
| 280 | うまく取れないとき › oEmbed が 404（ない・非公開の動画）なら 404 |
| 281 | うまく取れないとき › YouTube が 500 なら 502 |
| 282 | うまく取れないとき › つながらない・時間切れ・転送されたら 502 |
| 283 | うまく取れないとき › 返事が大きすぎたら（64KB を超える）、読むのをやめて 502 |
| 284 | うまく取れないとき › 返事の形が違えば 502 |

### `storage/imageStorage.test.ts`（単体・8 件）

| No. | テストケース |
|---|---|
| 285 | フォルダに置く保存先 › 置いて、読んで、消せる。ないものは undefined |
| 286 | フォルダに置く保存先 › 一覧は UUID の名前のファイルだけ（ほかのファイルには触らない）。フォルダがまだなければ空 |
| 287 | フォルダに置く保存先 › 同じキーには上書きしない |
| 288 | フォルダに置く保存先 › UUID でないキー（../evil）は、読み書きの前に断る |
| 289 | フォルダに置く保存先 › UUID でないキー（../../etc/passwd）は、読み書きの前に断る |
| 290 | フォルダに置く保存先 › UUID でないキー（a/b）は、読み書きの前に断る |
| 291 | フォルダに置く保存先 › UUID でないキー（not-a-uuid）は、読み書きの前に断る |
| 292 | フォルダに置く保存先 › UUID でないキー（3f2c9a1e-7b4d-4e8a-9c21-5d6f0b8e1a47/../x）は、読み書きの前に断る |

## E2E テスト（Playwright）

### `auth.spec.ts`（E2E・4 件）

| No. | テストケース |
|---|---|
| 293 | ログイン › ログインしていなければ、メモの画面からサインイン画面へ移る |
| 294 | ログイン › 登録するとメモの画面へ移り、ログアウトしてからサインインし直せる |
| 295 | ログイン › メモを開いている間にログインが切れたら、期限切れと出してサインイン画面へ移る |
| 296 | ログイン › パスワードが違えばサインインできず、エラーを出す |

### `images.spec.ts`（E2E・3 件）

| No. | テストケース |
|---|---|
| 297 | 「/」→「画像」で上げた画像が本文に出て、開き直しても残る。本文には画像の ID だけを保存する |
| 298 | 画像でないファイルは上げられない |
| 299 | ほかのユーザーの画像は、ID を知っていても見られない（404） |

### `isolation.spec.ts`（E2E・1 件）

| No. | テストケース |
|---|---|
| 300 | ほかのユーザーのメモは、見ることも書き換えることも消すこともできない（どれも 404） |

### `memos.spec.ts`（E2E・2 件）

| No. | テストケース |
|---|---|
| 301 | メモ › 新しいメモを作って書くと自動で保存され、再読み込みしても残る |
| 302 | メモ › サイドバーのメニューから削除すると、一覧から消える |

### `search.spec.ts`（E2E・3 件）

| No. | テストケース |
|---|---|
| 303 | 検索 › すべてのメモから探すと、タイトルに当たったメモが先に出て、押すと開く |
| 304 | 検索 › セクションの中だけを探せる。JSON の形を表す言葉には当たらない |
| 305 | 検索 › カタカナとひらがなを区別せずに探せる。当たったところは元の文字のまま色が付く |

### `settings.spec.ts`（E2E・1 件）

| No. | テストケース |
|---|---|
| 306 | 設定でユーザー名を変えると、サイドバーの名前も変わる。メールアドレスは変えられない |
