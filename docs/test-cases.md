# テストケース一覧

<!-- このファイルは e2e の npm run pdf が、テストのコードから作る。手で直さない -->

テストのコードから作った一覧（観点は [test-design.md](test-design.md)）。単体・API は 314 件（`backend/src/` から）、E2E は 14 件（`e2e/tests/` から）。

## 単体・API テスト（vitest）

### `app.test.ts`（API・4 件）

| No. | テストケース |
|---|---|
| 1 | CORS › 許可したフロント（FRONTEND_ORIGIN）には、Cookie 付きで読んでよいと返す |
| 2 | CORS › 他のオリジンには、そのオリジンを許可しない（ブラウザがレスポンスを読ませない） |
| 3 | CORS › プリフライト（PUT の前の確認）にも、許可したフロントだけを返す |
| 4 | どのルートにも一致しないリクエスト › 404 と { message } を返す |

### `routes/articles/articles.router.test.ts`（API・30 件）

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
| 23 | POST /articles › 本文がブロックの配列でない（type のないブロック）なら 400 で、サービスを呼ばない |
| 24 | PUT /articles/:id › id と入力をサービスに渡し、更新したメモを返す |
| 25 | PUT /articles/:id › 本文のブロックは、type 以外の項目（props・中の文字・入れ子）も落とさずにそのまま返す |
| 26 | PUT /articles/:id › 前の形（マークダウン）の本文は、文字列のまま受け取って返す |
| 27 | DELETE /articles/:id › id をサービスに渡し、消したメモを返す |
| 28 | DELETE /articles/:id › サービスが「見つからない」を投げたら 404 |
| 29 | PUT /articles/order › ID の並びをサービスに渡し、並べ替えたあとの一覧を { items: [...] } で返す（/:id の更新と取り違えない） |
| 30 | PUT /articles/order › 同じ ID が 2 回入っていたら 400 で、サービスを呼ばない |
| 31 | PUT /articles/order › サービスが「一覧が最新でない」を投げたら 409（他人のメモが混ざっていても同じ） |
| 32 | PUT /articles/:id/move › id・親・位置をサービスに渡し、移動したあとの一覧を { items: [...] } で返す |
| 33 | PUT /articles/:id/move › 親がなければ 400 で、サービスを呼ばない |
| 34 | PUT /articles/:id/move › サービスが「自分の中へは動かせない」を投げたら 400 で、その理由を返す |

### `routes/auth/auth.router.test.ts`（API・6 件）

| No. | テストケース |
|---|---|
| 35 | POST /auth/signin › 成功すると 200 でユーザーを返し、トークンは httpOnly の Cookie で返す（本文には入れない） |
| 36 | POST /auth/signin › 入力したメールアドレスとパスワードで照合する |
| 37 | POST /auth/signin › 照合できなければ 401（どちらが違うかは教えない）。Cookie は返さない |
| 38 | POST /auth/signin › 入力の形式が違えば 400 と issues を返し、照合しない |
| 39 | POST /auth/signin › 本文が JSON として読めなければ 400 |
| 40 | POST /auth/signout › トークンの Cookie を消す（ログインしていなくても呼べる） |

### `routes/images/images.router.test.ts`（API・11 件）

| No. | テストケース |
|---|---|
| 41 | POST /images › Cookie がなければ 401 で、受け取らない |
| 42 | POST /images › 画像のバイト列をそのままサービスに渡し、201 で情報を返す |
| 43 | POST /images › Content-Type が受け付ける画像でない（application/json）なら 400 で、サービスを呼ばない |
| 44 | POST /images › Content-Type が受け付ける画像でない（image/svg+xml）なら 400 で、サービスを呼ばない |
| 45 | POST /images › Content-Type が受け付ける画像でない（text/html）なら 400 で、サービスを呼ばない |
| 46 | POST /images › 5MB を超えたら 413 で、サービスを呼ばない |
| 47 | POST /images › サービスの 400（中身が画像でない）を返す |
| 48 | GET /images/:id › Cookie がなければ 401 |
| 49 | GET /images/:id › 画像そのものを、その種類で返す。共有のキャッシュに置かせず、同じサイトの画面からだけ読める |
| 50 | GET /images/:id › ID が UUID でなければ 400 で、サービスを呼ばない |
| 51 | GET /images/:id › 他人の画像・ない画像は 404（JSON のエラー） |

### `routes/sections/sections.router.test.ts`（API・14 件）

| No. | テストケース |
|---|---|
| 52 | 認証 › Cookie がなければ get /sections は 401 で、サービスを呼ばない |
| 53 | 認証 › Cookie がなければ post /sections は 401 で、サービスを呼ばない |
| 54 | 認証 › Cookie がなければ put /sections/2 は 401 で、サービスを呼ばない |
| 55 | 認証 › Cookie がなければ put /sections/order は 401 で、サービスを呼ばない |
| 56 | 認証 › Cookie がなければ delete /sections/2 は 401 で、サービスを呼ばない |
| 57 | GET /sections › トークンのユーザーで一覧を取り、{ items: [...] } で返す。スキーマにない項目は返さない |
| 58 | POST /sections › 作成すると 201 で、名前の前後の空白を除いてサービスに渡す |
| 59 | POST /sections › 名前が空なら 400 と issues を返し、サービスを呼ばない（バリデーションの代表。細部はスキーマの単体テスト） |
| 60 | PUT /sections/:id › id と名前をサービスに渡し、変更したセクションを返す |
| 61 | PUT /sections/:id › サービスが「見つからない」を投げたら 404（他人のセクションも同じ） |
| 62 | PUT /sections/order › ID の並びをサービスに渡し、並べ替えたあとの一覧を返す（/:id の名前の変更と取り違えない） |
| 63 | PUT /sections/order › サービスが「一覧が最新でない」を投げたら 409 |
| 64 | DELETE /sections/:id › id をサービスに渡し、消したセクションを返す |
| 65 | DELETE /sections/:id › サービスが「見つからない」を投げたら 404 |

### `routes/users/users.router.test.ts`（API・15 件）

| No. | テストケース |
|---|---|
| 66 | POST /users › 登録すると 201 でユーザーを返し、そのままログインした状態の Cookie を発行する |
| 67 | POST /users › パスワードなど、スキーマにない項目は返さない |
| 68 | POST /users › メールアドレスが登録済みなら 409 で、Cookie は発行しない |
| 69 | POST /users › 入力の形式が違えば 400 と issues を返し、登録しない |
| 70 | GET /users/me › Cookie がなければ 401 |
| 71 | GET /users/me › Cookie のトークンが不正なら 401 |
| 72 | GET /users/me › 前の方式（Authorization ヘッダー）では受け付けない |
| 73 | GET /users/me › 正しい Cookie なら、トークンのユーザーを返し、期限を延ばした Cookie を発行し直す |
| 74 | GET /users/me › パスワードなど、スキーマにない項目は返さない |
| 75 | GET /users/me › トークンが有効でも、ユーザーが消えていれば 401 |
| 76 | PUT /users/me › Cookie がなければ 401 で、変えない |
| 77 | PUT /users/me › トークンのユーザー ID と入力をサービスに渡し、変えたユーザーを返す（パスワードは返さない） |
| 78 | PUT /users/me/password › Cookie がなければ 401 で、変えない |
| 79 | PUT /users/me/password › トークンのユーザー ID と入力をサービスに渡し、ユーザーを返す（パスワードは返さない） |
| 80 | PUT /users/me/password › 今のパスワードが違えば 400 で、どの項目かを issues で返す（401 にはしない） |

### `routes/youtube/youtube.router.test.ts`（API・5 件）

| No. | テストケース |
|---|---|
| 81 | GET /youtube/videos/:videoId › Cookie がなければ 401 で、YouTube へ取りに行かない |
| 82 | GET /youtube/videos/:videoId › 動画の情報を返す。スキーマにない項目は返さない |
| 83 | GET /youtube/videos/:videoId › ID の形が違えば 400 で、YouTube へ取りに行かない（細かい形は YoutubeService.test.ts） |
| 84 | GET /youtube/videos/:videoId › サービスの例外を 404 にする |
| 85 | GET /youtube/videos/:videoId › サービスの例外を 502 にする |

### `schemas/article.schema.test.ts`（単体・58 件）

| No. | テストケース |
|---|---|
| 86 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルと本文（ブロックの配列）があれば通る |
| 87 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルの前後の空白は取り除く |
| 88 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文は空（[]）でもよい |
| 89 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › ブロックの type 以外の項目（props・中の文字・入れ子の children）は、手を加えずにすべて受け取る |
| 90 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 前の形（マークダウン）の文字列も、空白も含めて手を加えずに受け取る |
| 91 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「数値」ならエラー |
| 92 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「null」ならエラー |
| 93 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「オブジェクト（配列でない）」ならエラー |
| 94 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「type のないブロック」ならエラー |
| 95 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「type が文字列でないブロック」ならエラー |
| 96 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「ブロックでない値の入った配列」ならエラー |
| 97 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルが「空」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 98 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルが「空白だけ」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 99 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルは 255 文字まで通り、256 文字ならエラー |
| 100 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルや本文がない・文字列でないならエラー |
| 101 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › id や authorId を送っても受け取らない（クライアントに決めさせない） |
| 102 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルと本文（ブロックの配列）があれば通る |
| 103 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルの前後の空白は取り除く |
| 104 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文は空（[]）でもよい |
| 105 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › ブロックの type 以外の項目（props・中の文字・入れ子の children）は、手を加えずにすべて受け取る |
| 106 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 前の形（マークダウン）の文字列も、空白も含めて手を加えずに受け取る |
| 107 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「数値」ならエラー |
| 108 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「null」ならエラー |
| 109 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「オブジェクト（配列でない）」ならエラー |
| 110 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「type のないブロック」ならエラー |
| 111 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「type が文字列でないブロック」ならエラー |
| 112 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「ブロックでない値の入った配列」ならエラー |
| 113 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルが「空」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 114 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルが「空白だけ」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 115 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルは 255 文字まで通り、256 文字ならエラー |
| 116 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルや本文がない・文字列でないならエラー |
| 117 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › id や authorId を送っても受け取らない（クライアントに決めさせない） |
| 118 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成では親のメモを指定できる。指定しなければ一番上の階層（null） |
| 119 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が 0 ならエラー |
| 120 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が -1 ならエラー |
| 121 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が 1.5 ならエラー |
| 122 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が 5 ならエラー |
| 123 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 更新では親のメモを受け取らない（移動は別の API） |
| 124 | URL の /:id のバリデーション（ArticleParams） › 数字の文字列を数値にする |
| 125 | URL の /:id のバリデーション（ArticleParams） › "abc" はエラー |
| 126 | URL の /:id のバリデーション（ArticleParams） › "0" はエラー |
| 127 | URL の /:id のバリデーション（ArticleParams） › "-1" はエラー |
| 128 | URL の /:id のバリデーション（ArticleParams） › "1.5" はエラー |
| 129 | URL の /:id のバリデーション（ArticleParams） › "" はエラー |
| 130 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID の配列なら通る（空でもよい：メモが 1 件もないとき）。親を指定しなければ一番上の階層（null） |
| 131 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › 同じ ID が 2 回入っていたらエラー |
| 132 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 0 ならエラー |
| 133 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 負の数 ならエラー |
| 134 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 小数 ならエラー |
| 135 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 文字列 ならエラー |
| 136 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ids がない・配列でないならエラー |
| 137 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › 1000 件までは通り、1001 件ならエラー |
| 138 | 移動の入力のバリデーション（MoveArticleBody） › 親（null なら一番上の階層）と位置なら通る。位置を指定しなければ 0（一番上） |
| 139 | 移動の入力のバリデーション（MoveArticleBody） › 親は省略できない（一番上の階層へ動かすときも null を送る。送り忘れで一番上に動かないように） |
| 140 | 移動の入力のバリデーション（MoveArticleBody） › 親の ID が 0 ならエラー |
| 141 | 移動の入力のバリデーション（MoveArticleBody） › セクションの ID が 0 ならエラー |
| 142 | 移動の入力のバリデーション（MoveArticleBody） › 位置が負の数 ならエラー |
| 143 | 移動の入力のバリデーション（MoveArticleBody） › 位置が小数 ならエラー |

### `schemas/auth.schema.test.ts`（単体・6 件）

| No. | テストケース |
|---|---|
| 144 | サインインの入力のバリデーション（SigninBody） › メールアドレスとパスワードがあれば通る |
| 145 | サインインの入力のバリデーション（SigninBody） › メールアドレスが "sample" ならエラー |
| 146 | サインインの入力のバリデーション（SigninBody） › メールアドレスが "sample@" ならエラー |
| 147 | サインインの入力のバリデーション（SigninBody） › メールアドレスが "@test.com" ならエラー |
| 148 | サインインの入力のバリデーション（SigninBody） › メールアドレスが空なら「入力してください」 |
| 149 | サインインの入力のバリデーション（SigninBody） › パスワードが空ならエラー |

### `schemas/section.schema.test.ts`（単体・20 件）

| No. | テストケース |
|---|---|
| 150 | CreateSectionBody › 名前があれば通る。前後の空白は取り除く |
| 151 | CreateSectionBody › 名前が「空」ならエラー（見出しが見分けられないため） |
| 152 | CreateSectionBody › 名前が「空白だけ」ならエラー（見出しが見分けられないため） |
| 153 | CreateSectionBody › 名前は 255 文字まで |
| 154 | CreateSectionBody › 名前がない・文字列でないならエラー |
| 155 | CreateSectionBody › id や authorId を送っても受け取らない |
| 156 | UpdateSectionBody › 名前があれば通る。前後の空白は取り除く |
| 157 | UpdateSectionBody › 名前が「空」ならエラー（見出しが見分けられないため） |
| 158 | UpdateSectionBody › 名前が「空白だけ」ならエラー（見出しが見分けられないため） |
| 159 | UpdateSectionBody › 名前は 255 文字まで |
| 160 | UpdateSectionBody › 名前がない・文字列でないならエラー |
| 161 | UpdateSectionBody › id や authorId を送っても受け取らない |
| 162 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › ID の配列なら通る（空でもよい：セクションが 1 つもないとき） |
| 163 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › 「同じ ID が 2 回」ならエラー |
| 164 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › 「ID が 0」ならエラー |
| 165 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › 「ID が文字列」ならエラー |
| 166 | URL の id（SectionParams） › 数字の文字列を数値にする |
| 167 | URL の id（SectionParams） › 0 ならエラー |
| 168 | URL の id（SectionParams） › abc ならエラー |
| 169 | URL の id（SectionParams） › 1.5 ならエラー |

### `schemas/user.schema.test.ts`（単体・20 件）

| No. | テストケース |
|---|---|
| 170 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名・メールアドレス・パスワードがあれば通る |
| 171 | ユーザー登録の入力のバリデーション（CreateUserBody） › id を送っても受け取らない（クライアントに決めさせない） |
| 172 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 前後の空白は取り除く |
| 173 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 「空」ならエラー |
| 174 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 「空白だけ」ならエラー |
| 175 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 50 文字まで通り、51 文字ならエラー |
| 176 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › "new" ならエラー |
| 177 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › "new@" ならエラー |
| 178 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › 空・送られていないときは「入力してください」 |
| 179 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › 255 文字を超えたらエラー |
| 180 | ユーザー登録の入力のバリデーション（CreateUserBody） › パスワード › 8 文字なら通り、7 文字ならエラー |
| 181 | ユーザー登録の入力のバリデーション（CreateUserBody） › パスワード › 半角 72 文字（72 バイト）まで通り、73 文字ならエラー |
| 182 | ユーザー登録の入力のバリデーション（CreateUserBody） › パスワード › 全角は 1 文字 3 バイトなので、24 文字まで通り、25 文字ならエラー |
| 183 | ユーザー名の変更の入力のバリデーション（UpdateProfileBody） › ユーザー名があれば通る。前後の空白は取り除く |
| 184 | ユーザー名の変更の入力のバリデーション（UpdateProfileBody） › id・メールアドレス・パスワードを送っても受け取らない（メールアドレスは変えない。パスワードは別の API で変える） |
| 185 | ユーザー名の変更の入力のバリデーション（UpdateProfileBody） › ルールは登録と同じ（空の名前はエラー） |
| 186 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 今のパスワードと新しいパスワードがあれば通る |
| 187 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 今のパスワードは、登録のルール（8 文字以上）で確かめ直さない（照合するだけ） |
| 188 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 今のパスワードが空ならエラー |
| 189 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 新しいパスワードのルールは登録と同じ（8 文字以上・72 バイト以内） |

### `services/articles/ArticleService.test.ts`（単体・43 件）

| No. | テストケース |
|---|---|
| 190 | 一覧（list） › トークンのユーザーのメモだけを、並び順（同じなら作成日時の新しい順）に取る |
| 191 | 一覧（list） › authorId は返さず、日時は ISO 形式の文字列にする |
| 192 | 1 件取得（get） › id とトークンのユーザーの両方で探す |
| 193 | 1 件取得（get） › 見つからない（他人のメモ・存在しないメモ）なら 404 |
| 194 | 本文（JSONB）の読み書き › DB の本文（ブロックの配列）は、そのまま返す。前の形（マークダウン）の文字列も文字列のまま返す |
| 195 | 本文（JSONB）の読み書き › DB の本文が「配列でない JSON」（形が崩れている）なら、エラーにせず JSON の文字列にして返す（1 件で一覧全体が止まらないように） |
| 196 | 本文（JSONB）の読み書き › DB の本文が「ブロックでない値の配列」（形が崩れている）なら、エラーにせず JSON の文字列にして返す（1 件で一覧全体が止まらないように） |
| 197 | 本文（JSONB）の読み書き › DB の本文が「type のないブロック」（形が崩れている）なら、エラーにせず JSON の文字列にして返す（1 件で一覧全体が止まらないように） |
| 198 | 本文（JSONB）の読み書き › 保存するときは、ブロックの中の値を JSON の値のまま DB に渡す（入れ子・null・数値も） |
| 199 | 作成（create） › 作者はトークンのユーザーにし、同じ親の中の一番上（並び順の一番小さい値より 1 小さい）に置く |
| 200 | 作成（create） › 同じ親の中にメモがまだなければ、並び順は 0 |
| 201 | 作成（create） › 親を渡したら、親が自分のメモであることを確かめてから、その中に作る |
| 202 | 作成（create） › セクションを渡したら、自分のセクションであることを確かめてから、その一番上に作る |
| 203 | 作成（create） › セクションが他人のもの・ないものなら 404 で、作らない |
| 204 | 作成（create） › 親が他人のメモなら 404 で、作らない（他人のメモの中に入り込めない） |
| 205 | 更新（update） › 自分のメモであることを確かめてから、タイトルと本文を置き換える |
| 206 | 更新（update） › 他人のメモなら 404 で、update を呼ばない（書き換わらない） |
| 207 | 並べ替え（reorder） › トークンのユーザーの、その親の中のメモだけを見て、並び順が変わるメモだけを書き換える（更新日時は変えない） |
| 208 | 並べ替え（reorder） › 並び順が変わらないメモは書き換えない |
| 209 | 並べ替え（reorder） › 一番上の階層ならセクションごと、中のメモならセクションに関係なく（null）親で絞り込む |
| 210 | 並べ替え（reorder） › 他人のメモ（id 9）が混ざっている なら 409 で、何も書き換えない |
| 211 | 並べ替え（reorder） › 一部だけ なら 409 で、何も書き換えない |
| 212 | 並べ替え（reorder） › 自分のメモより多い（別のタブで消したメモ・別の親のメモが残っている） なら 409 で、何も書き換えない |
| 213 | 移動（move） › トークンのユーザーのメモだけを見て、動かした先の位置に差し込み、変わるメモだけを書き換える（更新日時は変えない） |
| 214 | 移動（move） › 並び順が同じでも、親が変わるなら書き換える |
| 215 | 移動（move） › セクションへ動かすときは、自分のセクションであることを確かめ、そのセクションの兄弟の間に差し込む |
| 216 | 移動（move） › セクションのメモを、ほかのメモの中へ動かすと、セクションを持たなくなる（親についていく） |
| 217 | 移動（move） › 移動先のセクションが他人のもの・ないものなら 404 で、何も書き換えない |
| 218 | 移動（move） › 位置が子の数より大きければ、一番下に置く |
| 219 | 移動（move） › 動かすメモが他人のメモ（id 9） なら 404 で、何も書き換えない |
| 220 | 移動（move） › 移動先が他人のメモ（id 9） なら 404 で、何も書き換えない |
| 221 | 移動（move） › 自分自身の中 へは動かせない（400）で、何も書き換えない |
| 222 | 移動（move） › 子（2）の中 へは動かせない（400）で、何も書き換えない |
| 223 | 移動（move） › 孫（3）の中 へは動かせない（400）で、何も書き換えない |
| 224 | 削除（delete） › 自分のメモであることを確かめてから消し、消したメモを返す |
| 225 | 削除（delete） › 他人のメモなら 404 で、delete を呼ばない（消えない） |
| 226 | トークンの中身がない › 「一覧」は 401 で、DB に触らない |
| 227 | トークンの中身がない › 「1 件取得」は 401 で、DB に触らない |
| 228 | トークンの中身がない › 「作成」は 401 で、DB に触らない |
| 229 | トークンの中身がない › 「更新」は 401 で、DB に触らない |
| 230 | トークンの中身がない › 「削除」は 401 で、DB に触らない |
| 231 | トークンの中身がない › 「並べ替え」は 401 で、DB に触らない |
| 232 | トークンの中身がない › 「移動」は 401 で、DB に触らない |

### `services/auth/AuthService.test.ts`（単体・18 件）

| No. | テストケース |
|---|---|
| 233 | AuthService › createToken / checkToken › 発行したトークンを検証すると、同じユーザー ID が取り出せる |
| 234 | AuthService › createToken / checkToken › トークンの中身はユーザー ID（sub）だけで、メールアドレスなどは入らない |
| 235 | AuthService › createToken / checkToken › 有効期限は TOKEN_EXPIRES_IN（テストでは 3600 秒） |
| 236 | AuthService › createToken / checkToken › 有効期限を過ぎたトークンは受け付けない |
| 237 | AuthService › createToken / checkToken › 有効期限の直前なら受け付ける |
| 238 | AuthService › checkToken が受け付けないトークン › 空文字（Cookie がない） |
| 239 | AuthService › checkToken が受け付けないトークン › 中身を書き換えたトークン（署名が合わない） |
| 240 | AuthService › checkToken が受け付けないトークン › 別の鍵で署名したトークン |
| 241 | AuthService › checkToken が受け付けないトークン › 署名なし（alg: none）のトークン |
| 242 | AuthService › checkToken が受け付けないトークン › HS256 以外のアルゴリズムで署名したトークン |
| 243 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub がない |
| 244 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が数値でない |
| 245 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が 0 |
| 246 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が負の数 |
| 247 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が小数 |
| 248 | AuthService › hashPassword / verifyPassword › ハッシュは bcrypt の形式で、元のパスワードは含まない |
| 249 | AuthService › hashPassword / verifyPassword › 同じパスワードでも、ソルトが違うので毎回違うハッシュになる |
| 250 | AuthService › hashPassword / verifyPassword › 正しいパスワードなら true、違えば false |

### `services/images/ImageService.test.ts`（単体・19 件）

| No. | テストケース |
|---|---|
| 251 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/png |
| 252 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/jpeg |
| 253 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/gif |
| 254 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/webp |
| 255 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：SVG（中にスクリプトを書ける） |
| 256 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：HTML |
| 257 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：途中で切れた PNG |
| 258 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：RIFF だが WebP でない（WAV） |
| 259 | 上げる（upload） › サーバーが作った UUID の名前で中身を置き、DB にトークンのユーザーの画像として情報を入れる |
| 260 | 上げる（upload） › 空 なら 400 で、置かない・DB に入れない |
| 261 | 上げる（upload） › 画像でない（SVG） なら 400 で、置かない・DB に入れない |
| 262 | 上げる（upload） › 5MB を超えたら 400 |
| 263 | 上げる（upload） › DB に入れられなかったら、置いたファイルを消す |
| 264 | 見る（read） › トークンのユーザーの画像だけを探し、中身と種類を返す |
| 265 | 見る（read） › 他人の画像・ない画像（条件に合う行がない）なら 404 で、中身を読まない |
| 266 | 見る（read） › DB にあっても、中身のファイルがなければ 404 |
| 267 | 使われていない画像の掃除（cleanupUnused） › どの本文にも出てこない、1 日以上前の画像だけを、DB の行とファイルから消す |
| 268 | 使われていない画像の掃除（cleanupUnused） › 消すものがなければ、何も消さない |
| 269 | 使われていない画像の掃除（cleanupUnused） › DB に行がないファイル（ユーザーを消したときに残ったものなど）も消す |

### `services/sections/SectionService.test.ts`（単体・15 件）

| No. | テストケース |
|---|---|
| 270 | 一覧（list） › トークンのユーザーのセクションだけを、並び順（同じなら作った順）に取る。authorId と並び順は返さない |
| 271 | 作成（create） › 作者はトークンのユーザーにし、一番下（並び順の一番大きい値より 1 大きい）に置く |
| 272 | 作成（create） › セクションがまだなければ、並び順は 0 |
| 273 | 名前の変更（update） › 自分のセクションであることを確かめてから、名前を変える |
| 274 | 名前の変更（update） › 他人のセクションなら 404 で、update を呼ばない |
| 275 | 並べ替え（reorder） › トークンのユーザーのセクションだけを見て、並び順が変わるものだけを書き換える（更新日時は変えない） |
| 276 | 並べ替え（reorder） › 他人のセクション（id 9）が混ざっている なら 409 で、何も書き換えない |
| 277 | 並べ替え（reorder） › 一部だけ なら 409 で、何も書き換えない |
| 278 | 削除（delete） › 自分のセクションであることを確かめてから消し、消したセクションを返す |
| 279 | 削除（delete） › 他人のセクションなら 404 で、delete を呼ばない（他人のメモも消えない） |
| 280 | トークンの中身がない › 「一覧」は 401 で、DB に触らない |
| 281 | トークンの中身がない › 「作成」は 401 で、DB に触らない |
| 282 | トークンの中身がない › 「名前の変更」は 401 で、DB に触らない |
| 283 | トークンの中身がない › 「並べ替え」は 401 で、DB に触らない |
| 284 | トークンの中身がない › 「削除」は 401 で、DB に触らない |

### `services/users/UserService.test.ts`（単体・3 件）

| No. | テストケース |
|---|---|
| 285 | パスワードの変更（changePassword） › 今のパスワードが正しければ、トークンのユーザーのパスワードを、新しいパスワードのハッシュに変える |
| 286 | パスワードの変更（changePassword） › 今のパスワードが違えば 400 で、パスワードを変えない |
| 287 | パスワードの変更（changePassword） › ユーザーが消えていれば 401 で、何も変えない |

### `services/youtube/YoutubeService.test.ts`（単体・19 件）

| No. | テストケース |
|---|---|
| 288 | 取りに行く先 › 決まった 2 か所（www.youtube.com の oEmbed と i.ytimg.com）だけへ、転送をたどらずに取りに行く |
| 289 | 取りに行く先 › ID の形が違えば（abc）400 で、どこへも取りに行かない |
| 290 | 取りに行く先 › ID の形が違えば（dQw4w9WgXcQx）400 で、どこへも取りに行かない |
| 291 | 取りに行く先 › ID の形が違えば（dQw4w9WgX/Q）400 で、どこへも取りに行かない |
| 292 | 取りに行く先 › ID の形が違えば（../../etc/p）400 で、どこへも取りに行かない |
| 293 | 取りに行く先 › ID の形が違えば（localhost:5）400 で、どこへも取りに行かない |
| 294 | 返す中身 › タイトル・チャンネルの名前と、サムネイルを data: URL にして返す |
| 295 | 返す中身 › タイトルの制御文字を消し、長すぎるものは切る |
| 296 | 返す中身 › サムネイルが JPEG でない（HTML・SVG など）なら、サムネイルは null（カードは出す） |
| 297 | 返す中身 › サムネイルが取れなくても、サムネイルを null にしてカードは出す |
| 298 | 返す中身 › 同じ動画は覚えておき、2 回目は YouTube へ取りに行かない |
| 299 | うまく取れないとき › oEmbed が 400（ない・非公開の動画）なら 404 |
| 300 | うまく取れないとき › oEmbed が 401（ない・非公開の動画）なら 404 |
| 301 | うまく取れないとき › oEmbed が 403（ない・非公開の動画）なら 404 |
| 302 | うまく取れないとき › oEmbed が 404（ない・非公開の動画）なら 404 |
| 303 | うまく取れないとき › YouTube が 500 なら 502 |
| 304 | うまく取れないとき › つながらない・時間切れ・転送されたら 502 |
| 305 | うまく取れないとき › 返事が大きすぎたら（64KB を超える）、読むのをやめて 502 |
| 306 | うまく取れないとき › 返事の形が違えば 502 |

### `storage/imageStorage.test.ts`（単体・8 件）

| No. | テストケース |
|---|---|
| 307 | フォルダに置く保存先 › 置いて、読んで、消せる。ないものは undefined |
| 308 | フォルダに置く保存先 › 一覧は UUID の名前のファイルだけ（ほかのファイルには触らない）。フォルダがまだなければ空 |
| 309 | フォルダに置く保存先 › 同じキーには上書きしない |
| 310 | フォルダに置く保存先 › UUID でないキー（../evil）は、読み書きの前に断る |
| 311 | フォルダに置く保存先 › UUID でないキー（../../etc/passwd）は、読み書きの前に断る |
| 312 | フォルダに置く保存先 › UUID でないキー（a/b）は、読み書きの前に断る |
| 313 | フォルダに置く保存先 › UUID でないキー（not-a-uuid）は、読み書きの前に断る |
| 314 | フォルダに置く保存先 › UUID でないキー（3f2c9a1e-7b4d-4e8a-9c21-5d6f0b8e1a47/../x）は、読み書きの前に断る |

## E2E テスト（Playwright）

### `auth.spec.ts`（E2E・4 件）

| No. | テストケース |
|---|---|
| 315 | ログイン › ログインしていなければ、メモの画面からサインイン画面へ移る |
| 316 | ログイン › 登録するとメモの画面へ移り、ログアウトしてからサインインし直せる |
| 317 | ログイン › メモを開いている間にログインが切れたら、期限切れと出してサインイン画面へ移る |
| 318 | ログイン › パスワードが違えばサインインできず、エラーを出す |

### `images.spec.ts`（E2E・3 件）

| No. | テストケース |
|---|---|
| 319 | 「/」→「画像」で上げた画像が本文に出て、開き直しても残る。本文には画像の ID だけを保存する |
| 320 | 画像でないファイルは上げられない |
| 321 | ほかのユーザーの画像は、ID を知っていても見られない（404） |

### `isolation.spec.ts`（E2E・1 件）

| No. | テストケース |
|---|---|
| 322 | ほかのユーザーのメモは、見ることも書き換えることも消すこともできない（どれも 404） |

### `memos.spec.ts`（E2E・2 件）

| No. | テストケース |
|---|---|
| 323 | メモ › 新しいメモを作って書くと自動で保存され、再読み込みしても残る |
| 324 | メモ › サイドバーのメニューから削除すると、一覧から消える |

### `search.spec.ts`（E2E・3 件）

| No. | テストケース |
|---|---|
| 325 | 検索 › すべてのメモから探すと、タイトルに当たったメモが先に出て、押すと開く |
| 326 | 検索 › セクションの中だけを探せる。JSON の形を表す言葉には当たらない |
| 327 | 検索 › カタカナとひらがなを区別せずに探せる。当たったところは元の文字のまま色が付く |

### `settings.spec.ts`（E2E・1 件）

| No. | テストケース |
|---|---|
| 328 | 設定でユーザー名を変えると、サイドバーの名前も変わる。メールアドレスは変えられない |
