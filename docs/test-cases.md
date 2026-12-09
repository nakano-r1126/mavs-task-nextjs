# テストケース一覧

<!-- このファイルは e2e の npm run pdf が、テストのコードから作る。手で直さない -->

テストのコードから作った一覧（観点は [test-design.md](test-design.md)）。単体・API は 352 件（`backend/src/` から）、E2E は 21 件（`e2e/tests/` から）。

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

### `routes/comments/comments.router.test.ts`（API・11 件）

| No. | テストケース |
|---|---|
| 41 | 認証 › Cookie がなければ get /articles/3/comments は 401 で、サービスを呼ばない |
| 42 | 認証 › Cookie がなければ post /articles/3/comments は 401 で、サービスを呼ばない |
| 43 | 認証 › Cookie がなければ put /articles/3/comments/5 は 401 で、サービスを呼ばない |
| 44 | 認証 › Cookie がなければ delete /articles/3/comments/5 は 401 で、サービスを呼ばない |
| 45 | GET /articles/:id/comments › 200 で { items: [...] } を返す。メモの ID は数値にしてサービスに渡す |
| 46 | GET /articles/:id/comments › 他人のメモ・ないメモは 404 |
| 47 | POST /articles/:id/comments › 201 で作成したコメントを返す。threadId を渡さなければ null にしてサービスに渡す |
| 48 | POST /articles/:id/comments › 本文が空白だけなら 400 で、サービスを呼ばない（入力の細部は comment.schema.test.ts） |
| 49 | PUT /articles/:id/comments/:commentId › 200 で書き直したコメントを返す。メモとコメントの ID を数値にしてサービスに渡す |
| 50 | DELETE /articles/:id/comments/:commentId › 200 で消したコメントを返す |
| 51 | DELETE /articles/:id/comments/:commentId › 自分のコメントでなければ 404 |

### `routes/images/images.router.test.ts`（API・11 件）

| No. | テストケース |
|---|---|
| 52 | POST /images › Cookie がなければ 401 で、受け取らない |
| 53 | POST /images › 画像のバイト列をそのままサービスに渡し、201 で情報を返す |
| 54 | POST /images › Content-Type が受け付ける画像でない（application/json）なら 400 で、サービスを呼ばない |
| 55 | POST /images › Content-Type が受け付ける画像でない（image/svg+xml）なら 400 で、サービスを呼ばない |
| 56 | POST /images › Content-Type が受け付ける画像でない（text/html）なら 400 で、サービスを呼ばない |
| 57 | POST /images › 5MB を超えたら 413 で、サービスを呼ばない |
| 58 | POST /images › サービスの 400（中身が画像でない）を返す |
| 59 | GET /images/:id › Cookie がなければ 401 |
| 60 | GET /images/:id › 画像そのものを、その種類で返す。共有のキャッシュに置かせず、同じサイトの画面からだけ読める |
| 61 | GET /images/:id › ID が UUID でなければ 400 で、サービスを呼ばない |
| 62 | GET /images/:id › 他人の画像・ない画像は 404（JSON のエラー） |

### `routes/sections/sections.router.test.ts`（API・14 件）

| No. | テストケース |
|---|---|
| 63 | 認証 › Cookie がなければ get /sections は 401 で、サービスを呼ばない |
| 64 | 認証 › Cookie がなければ post /sections は 401 で、サービスを呼ばない |
| 65 | 認証 › Cookie がなければ put /sections/2 は 401 で、サービスを呼ばない |
| 66 | 認証 › Cookie がなければ put /sections/order は 401 で、サービスを呼ばない |
| 67 | 認証 › Cookie がなければ delete /sections/2 は 401 で、サービスを呼ばない |
| 68 | GET /sections › トークンのユーザーで一覧を取り、{ items: [...] } で返す。スキーマにない項目は返さない |
| 69 | POST /sections › 作成すると 201 で、名前の前後の空白を除いてサービスに渡す |
| 70 | POST /sections › 名前が空なら 400 と issues を返し、サービスを呼ばない（バリデーションの代表。細部はスキーマの単体テスト） |
| 71 | PUT /sections/:id › id と名前をサービスに渡し、変更したセクションを返す |
| 72 | PUT /sections/:id › サービスが「見つからない」を投げたら 404（他人のセクションも同じ） |
| 73 | PUT /sections/order › ID の並びをサービスに渡し、並べ替えたあとの一覧を返す（/:id の名前の変更と取り違えない） |
| 74 | PUT /sections/order › サービスが「一覧が最新でない」を投げたら 409 |
| 75 | DELETE /sections/:id › id をサービスに渡し、消したセクションを返す |
| 76 | DELETE /sections/:id › サービスが「見つからない」を投げたら 404 |

### `routes/users/users.router.test.ts`（API・15 件）

| No. | テストケース |
|---|---|
| 77 | POST /users › 登録すると 201 でユーザーを返し、そのままログインした状態の Cookie を発行する |
| 78 | POST /users › パスワードなど、スキーマにない項目は返さない |
| 79 | POST /users › メールアドレスが登録済みなら 409 で、Cookie は発行しない |
| 80 | POST /users › 入力の形式が違えば 400 と issues を返し、登録しない |
| 81 | GET /users/me › Cookie がなければ 401 |
| 82 | GET /users/me › Cookie のトークンが不正なら 401 |
| 83 | GET /users/me › 前の方式（Authorization ヘッダー）では受け付けない |
| 84 | GET /users/me › 正しい Cookie なら、トークンのユーザーを返し、期限を延ばした Cookie を発行し直す |
| 85 | GET /users/me › パスワードなど、スキーマにない項目は返さない |
| 86 | GET /users/me › トークンが有効でも、ユーザーが消えていれば 401 |
| 87 | PUT /users/me › Cookie がなければ 401 で、変えない |
| 88 | PUT /users/me › トークンのユーザー ID と入力をサービスに渡し、変えたユーザーを返す（パスワードは返さない） |
| 89 | PUT /users/me/password › Cookie がなければ 401 で、変えない |
| 90 | PUT /users/me/password › トークンのユーザー ID と入力をサービスに渡し、ユーザーを返す（パスワードは返さない） |
| 91 | PUT /users/me/password › 今のパスワードが違えば 400 で、どの項目かを issues で返す（401 にはしない） |

### `routes/youtube/youtube.router.test.ts`（API・5 件）

| No. | テストケース |
|---|---|
| 92 | GET /youtube/videos/:videoId › Cookie がなければ 401 で、YouTube へ取りに行かない |
| 93 | GET /youtube/videos/:videoId › 動画の情報を返す。スキーマにない項目は返さない |
| 94 | GET /youtube/videos/:videoId › ID の形が違えば 400 で、YouTube へ取りに行かない（細かい形は YoutubeService.test.ts） |
| 95 | GET /youtube/videos/:videoId › サービスの例外を 404 にする |
| 96 | GET /youtube/videos/:videoId › サービスの例外を 502 にする |

### `schemas/article.schema.test.ts`（単体・58 件）

| No. | テストケース |
|---|---|
| 97 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルと本文（ブロックの配列）があれば通る |
| 98 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルの前後の空白は取り除く |
| 99 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文は空（[]）でもよい |
| 100 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › ブロックの type 以外の項目（props・中の文字・入れ子の children）は、手を加えずにすべて受け取る |
| 101 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 前の形（マークダウン）の文字列も、空白も含めて手を加えずに受け取る |
| 102 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「数値」ならエラー |
| 103 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「null」ならエラー |
| 104 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「オブジェクト（配列でない）」ならエラー |
| 105 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「type のないブロック」ならエラー |
| 106 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「type が文字列でないブロック」ならエラー |
| 107 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › 本文が「ブロックでない値の入った配列」ならエラー |
| 108 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルが「空」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 109 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルが「空白だけ」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 110 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルは 255 文字まで通り、256 文字ならエラー |
| 111 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › タイトルや本文がない・文字列でないならエラー |
| 112 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › CreateArticleBody › id や authorId を送っても受け取らない（クライアントに決めさせない） |
| 113 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルと本文（ブロックの配列）があれば通る |
| 114 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルの前後の空白は取り除く |
| 115 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文は空（[]）でもよい |
| 116 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › ブロックの type 以外の項目（props・中の文字・入れ子の children）は、手を加えずにすべて受け取る |
| 117 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 前の形（マークダウン）の文字列も、空白も含めて手を加えずに受け取る |
| 118 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「数値」ならエラー |
| 119 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「null」ならエラー |
| 120 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「オブジェクト（配列でない）」ならエラー |
| 121 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「type のないブロック」ならエラー |
| 122 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「type が文字列でないブロック」ならエラー |
| 123 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › 本文が「ブロックでない値の入った配列」ならエラー |
| 124 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルが「空」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 125 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルが「空白だけ」でも通り、空の文字列になる（画面では「無題」と表示する） |
| 126 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルは 255 文字まで通り、256 文字ならエラー |
| 127 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › タイトルや本文がない・文字列でないならエラー |
| 128 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › UpdateArticleBody › id や authorId を送っても受け取らない（クライアントに決めさせない） |
| 129 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成では親のメモを指定できる。指定しなければ一番上の階層（null） |
| 130 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が 0 ならエラー |
| 131 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が -1 ならエラー |
| 132 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が 1.5 ならエラー |
| 133 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 作成の親のメモの ID が 5 ならエラー |
| 134 | メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody） › 更新では親のメモを受け取らない（移動は別の API） |
| 135 | URL の /:id のバリデーション（ArticleParams） › 数字の文字列を数値にする |
| 136 | URL の /:id のバリデーション（ArticleParams） › "abc" はエラー |
| 137 | URL の /:id のバリデーション（ArticleParams） › "0" はエラー |
| 138 | URL の /:id のバリデーション（ArticleParams） › "-1" はエラー |
| 139 | URL の /:id のバリデーション（ArticleParams） › "1.5" はエラー |
| 140 | URL の /:id のバリデーション（ArticleParams） › "" はエラー |
| 141 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID の配列なら通る（空でもよい：メモが 1 件もないとき）。親を指定しなければ一番上の階層（null） |
| 142 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › 同じ ID が 2 回入っていたらエラー |
| 143 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 0 ならエラー |
| 144 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 負の数 ならエラー |
| 145 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 小数 ならエラー |
| 146 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ID が 文字列 ならエラー |
| 147 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › ids がない・配列でないならエラー |
| 148 | 並べ替えの入力のバリデーション（ReorderArticlesBody） › 1000 件までは通り、1001 件ならエラー |
| 149 | 移動の入力のバリデーション（MoveArticleBody） › 親（null なら一番上の階層）と位置なら通る。位置を指定しなければ 0（一番上） |
| 150 | 移動の入力のバリデーション（MoveArticleBody） › 親は省略できない（一番上の階層へ動かすときも null を送る。送り忘れで一番上に動かないように） |
| 151 | 移動の入力のバリデーション（MoveArticleBody） › 親の ID が 0 ならエラー |
| 152 | 移動の入力のバリデーション（MoveArticleBody） › セクションの ID が 0 ならエラー |
| 153 | 移動の入力のバリデーション（MoveArticleBody） › 位置が負の数 ならエラー |
| 154 | 移動の入力のバリデーション（MoveArticleBody） › 位置が小数 ならエラー |

### `schemas/auth.schema.test.ts`（単体・6 件）

| No. | テストケース |
|---|---|
| 155 | サインインの入力のバリデーション（SigninBody） › メールアドレスとパスワードがあれば通る |
| 156 | サインインの入力のバリデーション（SigninBody） › メールアドレスが "sample" ならエラー |
| 157 | サインインの入力のバリデーション（SigninBody） › メールアドレスが "sample@" ならエラー |
| 158 | サインインの入力のバリデーション（SigninBody） › メールアドレスが "@test.com" ならエラー |
| 159 | サインインの入力のバリデーション（SigninBody） › メールアドレスが空なら「入力してください」 |
| 160 | サインインの入力のバリデーション（SigninBody） › パスワードが空ならエラー |

### `schemas/comment.schema.test.ts`（単体・14 件）

| No. | テストケース |
|---|---|
| 161 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › threadId を渡さなければ null（メモ全体へのコメント） |
| 162 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › threadId に UUID を渡すと、選択箇所へのコメント |
| 163 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › 本文の前後の空白は取り除く |
| 164 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › 本文が「空」ならエラー |
| 165 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › 本文が「空白だけ」ならエラー |
| 166 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › 本文が「2001 文字」ならエラー |
| 167 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › 本文が「数値」ならエラー |
| 168 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › 本文はちょうど 2000 文字まで書ける |
| 169 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › threadId が「UUID でない」ならエラー |
| 170 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › threadId が「数値」ならエラー |
| 171 | コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody） › 書き直しでは threadId を受け取らない（メモ全体か選択箇所かは変えない） |
| 172 | URL のパラメーター（CommentParams） › 文字列の ID を数値にする |
| 173 | URL のパラメーター（CommentParams） › ID が 1 以上の整数でなければエラー（0, 5） |
| 174 | URL のパラメーター（CommentParams） › ID が 1 以上の整数でなければエラー（3, abc） |

### `schemas/section.schema.test.ts`（単体・20 件）

| No. | テストケース |
|---|---|
| 175 | CreateSectionBody › 名前があれば通る。前後の空白は取り除く |
| 176 | CreateSectionBody › 名前が「空」ならエラー（見出しが見分けられないため） |
| 177 | CreateSectionBody › 名前が「空白だけ」ならエラー（見出しが見分けられないため） |
| 178 | CreateSectionBody › 名前は 255 文字まで |
| 179 | CreateSectionBody › 名前がない・文字列でないならエラー |
| 180 | CreateSectionBody › id や authorId を送っても受け取らない |
| 181 | UpdateSectionBody › 名前があれば通る。前後の空白は取り除く |
| 182 | UpdateSectionBody › 名前が「空」ならエラー（見出しが見分けられないため） |
| 183 | UpdateSectionBody › 名前が「空白だけ」ならエラー（見出しが見分けられないため） |
| 184 | UpdateSectionBody › 名前は 255 文字まで |
| 185 | UpdateSectionBody › 名前がない・文字列でないならエラー |
| 186 | UpdateSectionBody › id や authorId を送っても受け取らない |
| 187 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › ID の配列なら通る（空でもよい：セクションが 1 つもないとき） |
| 188 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › 「同じ ID が 2 回」ならエラー |
| 189 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › 「ID が 0」ならエラー |
| 190 | 並べ替えの入力のバリデーション（ReorderSectionsBody） › 「ID が文字列」ならエラー |
| 191 | URL の id（SectionParams） › 数字の文字列を数値にする |
| 192 | URL の id（SectionParams） › 0 ならエラー |
| 193 | URL の id（SectionParams） › abc ならエラー |
| 194 | URL の id（SectionParams） › 1.5 ならエラー |

### `schemas/user.schema.test.ts`（単体・20 件）

| No. | テストケース |
|---|---|
| 195 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名・メールアドレス・パスワードがあれば通る |
| 196 | ユーザー登録の入力のバリデーション（CreateUserBody） › id を送っても受け取らない（クライアントに決めさせない） |
| 197 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 前後の空白は取り除く |
| 198 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 「空」ならエラー |
| 199 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 「空白だけ」ならエラー |
| 200 | ユーザー登録の入力のバリデーション（CreateUserBody） › ユーザー名 › 50 文字まで通り、51 文字ならエラー |
| 201 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › "new" ならエラー |
| 202 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › "new@" ならエラー |
| 203 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › 空・送られていないときは「入力してください」 |
| 204 | ユーザー登録の入力のバリデーション（CreateUserBody） › メールアドレス › 255 文字を超えたらエラー |
| 205 | ユーザー登録の入力のバリデーション（CreateUserBody） › パスワード › 8 文字なら通り、7 文字ならエラー |
| 206 | ユーザー登録の入力のバリデーション（CreateUserBody） › パスワード › 半角 72 文字（72 バイト）まで通り、73 文字ならエラー |
| 207 | ユーザー登録の入力のバリデーション（CreateUserBody） › パスワード › 全角は 1 文字 3 バイトなので、24 文字まで通り、25 文字ならエラー |
| 208 | ユーザー名の変更の入力のバリデーション（UpdateProfileBody） › ユーザー名があれば通る。前後の空白は取り除く |
| 209 | ユーザー名の変更の入力のバリデーション（UpdateProfileBody） › id・メールアドレス・パスワードを送っても受け取らない（メールアドレスは変えない。パスワードは別の API で変える） |
| 210 | ユーザー名の変更の入力のバリデーション（UpdateProfileBody） › ルールは登録と同じ（空の名前はエラー） |
| 211 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 今のパスワードと新しいパスワードがあれば通る |
| 212 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 今のパスワードは、登録のルール（8 文字以上）で確かめ直さない（照合するだけ） |
| 213 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 今のパスワードが空ならエラー |
| 214 | パスワードの変更の入力のバリデーション（ChangePasswordBody） › 新しいパスワードのルールは登録と同じ（8 文字以上・72 バイト以内） |

### `services/articles/ArticleService.test.ts`（単体・43 件）

| No. | テストケース |
|---|---|
| 215 | 一覧（list） › トークンのユーザーのメモだけを、並び順（同じなら作成日時の新しい順）に取る |
| 216 | 一覧（list） › authorId は返さず、日時は ISO 形式の文字列にする |
| 217 | 1 件取得（get） › id とトークンのユーザーの両方で探す |
| 218 | 1 件取得（get） › 見つからない（他人のメモ・存在しないメモ）なら 404 |
| 219 | 本文（JSONB）の読み書き › DB の本文（ブロックの配列）は、そのまま返す。前の形（マークダウン）の文字列も文字列のまま返す |
| 220 | 本文（JSONB）の読み書き › DB の本文が「配列でない JSON」（形が崩れている）なら、エラーにせず JSON の文字列にして返す（1 件で一覧全体が止まらないように） |
| 221 | 本文（JSONB）の読み書き › DB の本文が「ブロックでない値の配列」（形が崩れている）なら、エラーにせず JSON の文字列にして返す（1 件で一覧全体が止まらないように） |
| 222 | 本文（JSONB）の読み書き › DB の本文が「type のないブロック」（形が崩れている）なら、エラーにせず JSON の文字列にして返す（1 件で一覧全体が止まらないように） |
| 223 | 本文（JSONB）の読み書き › 保存するときは、ブロックの中の値を JSON の値のまま DB に渡す（入れ子・null・数値も） |
| 224 | 作成（create） › 作者はトークンのユーザーにし、同じ親の中の一番上（並び順の一番小さい値より 1 小さい）に置く |
| 225 | 作成（create） › 同じ親の中にメモがまだなければ、並び順は 0 |
| 226 | 作成（create） › 親を渡したら、親が自分のメモであることを確かめてから、その中に作る |
| 227 | 作成（create） › セクションを渡したら、自分のセクションであることを確かめてから、その一番上に作る |
| 228 | 作成（create） › セクションが他人のもの・ないものなら 404 で、作らない |
| 229 | 作成（create） › 親が他人のメモなら 404 で、作らない（他人のメモの中に入り込めない） |
| 230 | 更新（update） › 自分のメモであることを確かめてから、タイトルと本文を置き換える |
| 231 | 更新（update） › 他人のメモなら 404 で、update を呼ばない（書き換わらない） |
| 232 | 並べ替え（reorder） › トークンのユーザーの、その親の中のメモだけを見て、並び順が変わるメモだけを書き換える（更新日時は変えない） |
| 233 | 並べ替え（reorder） › 並び順が変わらないメモは書き換えない |
| 234 | 並べ替え（reorder） › 一番上の階層ならセクションごと、中のメモならセクションに関係なく（null）親で絞り込む |
| 235 | 並べ替え（reorder） › 他人のメモ（id 9）が混ざっている なら 409 で、何も書き換えない |
| 236 | 並べ替え（reorder） › 一部だけ なら 409 で、何も書き換えない |
| 237 | 並べ替え（reorder） › 自分のメモより多い（別のタブで消したメモ・別の親のメモが残っている） なら 409 で、何も書き換えない |
| 238 | 移動（move） › トークンのユーザーのメモだけを見て、動かした先の位置に差し込み、変わるメモだけを書き換える（更新日時は変えない） |
| 239 | 移動（move） › 並び順が同じでも、親が変わるなら書き換える |
| 240 | 移動（move） › セクションへ動かすときは、自分のセクションであることを確かめ、そのセクションの兄弟の間に差し込む |
| 241 | 移動（move） › セクションのメモを、ほかのメモの中へ動かすと、セクションを持たなくなる（親についていく） |
| 242 | 移動（move） › 移動先のセクションが他人のもの・ないものなら 404 で、何も書き換えない |
| 243 | 移動（move） › 位置が子の数より大きければ、一番下に置く |
| 244 | 移動（move） › 動かすメモが他人のメモ（id 9） なら 404 で、何も書き換えない |
| 245 | 移動（move） › 移動先が他人のメモ（id 9） なら 404 で、何も書き換えない |
| 246 | 移動（move） › 自分自身の中 へは動かせない（400）で、何も書き換えない |
| 247 | 移動（move） › 子（2）の中 へは動かせない（400）で、何も書き換えない |
| 248 | 移動（move） › 孫（3）の中 へは動かせない（400）で、何も書き換えない |
| 249 | 削除（delete） › 自分のメモであることを確かめてから消し、消したメモを返す |
| 250 | 削除（delete） › 他人のメモなら 404 で、delete を呼ばない（消えない） |
| 251 | トークンの中身がない › 「一覧」は 401 で、DB に触らない |
| 252 | トークンの中身がない › 「1 件取得」は 401 で、DB に触らない |
| 253 | トークンの中身がない › 「作成」は 401 で、DB に触らない |
| 254 | トークンの中身がない › 「更新」は 401 で、DB に触らない |
| 255 | トークンの中身がない › 「削除」は 401 で、DB に触らない |
| 256 | トークンの中身がない › 「並べ替え」は 401 で、DB に触らない |
| 257 | トークンの中身がない › 「移動」は 401 で、DB に触らない |

### `services/auth/AuthService.test.ts`（単体・18 件）

| No. | テストケース |
|---|---|
| 258 | AuthService › createToken / checkToken › 発行したトークンを検証すると、同じユーザー ID が取り出せる |
| 259 | AuthService › createToken / checkToken › トークンの中身はユーザー ID（sub）だけで、メールアドレスなどは入らない |
| 260 | AuthService › createToken / checkToken › 有効期限は TOKEN_EXPIRES_IN（テストでは 3600 秒） |
| 261 | AuthService › createToken / checkToken › 有効期限を過ぎたトークンは受け付けない |
| 262 | AuthService › createToken / checkToken › 有効期限の直前なら受け付ける |
| 263 | AuthService › checkToken が受け付けないトークン › 空文字（Cookie がない） |
| 264 | AuthService › checkToken が受け付けないトークン › 中身を書き換えたトークン（署名が合わない） |
| 265 | AuthService › checkToken が受け付けないトークン › 別の鍵で署名したトークン |
| 266 | AuthService › checkToken が受け付けないトークン › 署名なし（alg: none）のトークン |
| 267 | AuthService › checkToken が受け付けないトークン › HS256 以外のアルゴリズムで署名したトークン |
| 268 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub がない |
| 269 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が数値でない |
| 270 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が 0 |
| 271 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が負の数 |
| 272 | AuthService › checkToken が受け付けないトークン › 正しく署名されていても、sub が小数 |
| 273 | AuthService › hashPassword / verifyPassword › ハッシュは bcrypt の形式で、元のパスワードは含まない |
| 274 | AuthService › hashPassword / verifyPassword › 同じパスワードでも、ソルトが違うので毎回違うハッシュになる |
| 275 | AuthService › hashPassword / verifyPassword › 正しいパスワードなら true、違えば false |

### `services/comments/CommentService.test.ts`（単体・13 件）

| No. | テストケース |
|---|---|
| 276 | コメントできるメモか（持ち主だけ） › メモは、トークンのユーザーのものに絞って探す |
| 277 | コメントできるメモか（持ち主だけ） › 「一覧」：他人のメモ・ないメモなら 404 で、コメントを読み書きしない |
| 278 | コメントできるメモか（持ち主だけ） › 「作成」：他人のメモ・ないメモなら 404 で、コメントを読み書きしない |
| 279 | コメントできるメモか（持ち主だけ） › 「書き直し」：他人のメモ・ないメモなら 404 で、コメントを読み書きしない |
| 280 | コメントできるメモか（持ち主だけ） › 「削除」：他人のメモ・ないメモなら 404 で、コメントを読み書きしない |
| 281 | コメントできるメモか（持ち主だけ） › トークンがなければ 401（DB を見ない） |
| 282 | 一覧（list） › メモのコメントを書いた順に、書いた人のユーザー名と一緒に返す（authorId は author にまとめる） |
| 283 | 作成（create） › 「メモ全体」へのコメント：書いた人はトークンのユーザーにし、threadId はそのまま保存する |
| 284 | 作成（create） › 「選択箇所」へのコメント：書いた人はトークンのユーザーにし、threadId はそのまま保存する |
| 285 | 書き直し・削除（自分のコメントだけ） › コメントは、そのメモの、トークンのユーザーが書いたものに絞って探す |
| 286 | 書き直し・削除（自分のコメントだけ） › 「書き直し」：自分のコメントでない（ほかの人のもの・ほかのメモのもの・ない）なら 404 で、変えない |
| 287 | 書き直し・削除（自分のコメントだけ） › 「削除」：自分のコメントでない（ほかの人のもの・ほかのメモのもの・ない）なら 404 で、変えない |
| 288 | 書き直し・削除（自分のコメントだけ） › 削除すると、消したコメントを返す |

### `services/images/ImageService.test.ts`（単体・19 件）

| No. | テストケース |
|---|---|
| 289 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/png |
| 290 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/jpeg |
| 291 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/gif |
| 292 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › image/webp |
| 293 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：SVG（中にスクリプトを書ける） |
| 294 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：HTML |
| 295 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：途中で切れた PNG |
| 296 | 画像の種類を、中身の先頭のバイトで決める（detectImageType） › 画像でないもの：RIFF だが WebP でない（WAV） |
| 297 | 上げる（upload） › サーバーが作った UUID の名前で中身を置き、DB にトークンのユーザーの画像として情報を入れる |
| 298 | 上げる（upload） › 空 なら 400 で、置かない・DB に入れない |
| 299 | 上げる（upload） › 画像でない（SVG） なら 400 で、置かない・DB に入れない |
| 300 | 上げる（upload） › 5MB を超えたら 400 |
| 301 | 上げる（upload） › DB に入れられなかったら、置いたファイルを消す |
| 302 | 見る（read） › トークンのユーザーの画像だけを探し、中身と種類を返す |
| 303 | 見る（read） › 他人の画像・ない画像（条件に合う行がない）なら 404 で、中身を読まない |
| 304 | 見る（read） › DB にあっても、中身のファイルがなければ 404 |
| 305 | 使われていない画像の掃除（cleanupUnused） › どの本文にも出てこない、1 日以上前の画像だけを、DB の行とファイルから消す |
| 306 | 使われていない画像の掃除（cleanupUnused） › 消すものがなければ、何も消さない |
| 307 | 使われていない画像の掃除（cleanupUnused） › DB に行がないファイル（ユーザーを消したときに残ったものなど）も消す |

### `services/sections/SectionService.test.ts`（単体・15 件）

| No. | テストケース |
|---|---|
| 308 | 一覧（list） › トークンのユーザーのセクションだけを、並び順（同じなら作った順）に取る。authorId と並び順は返さない |
| 309 | 作成（create） › 作者はトークンのユーザーにし、一番下（並び順の一番大きい値より 1 大きい）に置く |
| 310 | 作成（create） › セクションがまだなければ、並び順は 0 |
| 311 | 名前の変更（update） › 自分のセクションであることを確かめてから、名前を変える |
| 312 | 名前の変更（update） › 他人のセクションなら 404 で、update を呼ばない |
| 313 | 並べ替え（reorder） › トークンのユーザーのセクションだけを見て、並び順が変わるものだけを書き換える（更新日時は変えない） |
| 314 | 並べ替え（reorder） › 他人のセクション（id 9）が混ざっている なら 409 で、何も書き換えない |
| 315 | 並べ替え（reorder） › 一部だけ なら 409 で、何も書き換えない |
| 316 | 削除（delete） › 自分のセクションであることを確かめてから消し、消したセクションを返す |
| 317 | 削除（delete） › 他人のセクションなら 404 で、delete を呼ばない（他人のメモも消えない） |
| 318 | トークンの中身がない › 「一覧」は 401 で、DB に触らない |
| 319 | トークンの中身がない › 「作成」は 401 で、DB に触らない |
| 320 | トークンの中身がない › 「名前の変更」は 401 で、DB に触らない |
| 321 | トークンの中身がない › 「並べ替え」は 401 で、DB に触らない |
| 322 | トークンの中身がない › 「削除」は 401 で、DB に触らない |

### `services/users/UserService.test.ts`（単体・3 件）

| No. | テストケース |
|---|---|
| 323 | パスワードの変更（changePassword） › 今のパスワードが正しければ、トークンのユーザーのパスワードを、新しいパスワードのハッシュに変える |
| 324 | パスワードの変更（changePassword） › 今のパスワードが違えば 400 で、パスワードを変えない |
| 325 | パスワードの変更（changePassword） › ユーザーが消えていれば 401 で、何も変えない |

### `services/youtube/YoutubeService.test.ts`（単体・19 件）

| No. | テストケース |
|---|---|
| 326 | 取りに行く先 › 決まった 2 か所（www.youtube.com の oEmbed と i.ytimg.com）だけへ、転送をたどらずに取りに行く |
| 327 | 取りに行く先 › ID の形が違えば（abc）400 で、どこへも取りに行かない |
| 328 | 取りに行く先 › ID の形が違えば（dQw4w9WgXcQx）400 で、どこへも取りに行かない |
| 329 | 取りに行く先 › ID の形が違えば（dQw4w9WgX/Q）400 で、どこへも取りに行かない |
| 330 | 取りに行く先 › ID の形が違えば（../../etc/p）400 で、どこへも取りに行かない |
| 331 | 取りに行く先 › ID の形が違えば（localhost:5）400 で、どこへも取りに行かない |
| 332 | 返す中身 › タイトル・チャンネルの名前と、サムネイルを data: URL にして返す |
| 333 | 返す中身 › タイトルの制御文字を消し、長すぎるものは切る |
| 334 | 返す中身 › サムネイルが JPEG でない（HTML・SVG など）なら、サムネイルは null（カードは出す） |
| 335 | 返す中身 › サムネイルが取れなくても、サムネイルを null にしてカードは出す |
| 336 | 返す中身 › 同じ動画は覚えておき、2 回目は YouTube へ取りに行かない |
| 337 | うまく取れないとき › oEmbed が 400（ない・非公開の動画）なら 404 |
| 338 | うまく取れないとき › oEmbed が 401（ない・非公開の動画）なら 404 |
| 339 | うまく取れないとき › oEmbed が 403（ない・非公開の動画）なら 404 |
| 340 | うまく取れないとき › oEmbed が 404（ない・非公開の動画）なら 404 |
| 341 | うまく取れないとき › YouTube が 500 なら 502 |
| 342 | うまく取れないとき › つながらない・時間切れ・転送されたら 502 |
| 343 | うまく取れないとき › 返事が大きすぎたら（64KB を超える）、読むのをやめて 502 |
| 344 | うまく取れないとき › 返事の形が違えば 502 |

### `storage/imageStorage.test.ts`（単体・8 件）

| No. | テストケース |
|---|---|
| 345 | フォルダに置く保存先 › 置いて、読んで、消せる。ないものは undefined |
| 346 | フォルダに置く保存先 › 一覧は UUID の名前のファイルだけ（ほかのファイルには触らない）。フォルダがまだなければ空 |
| 347 | フォルダに置く保存先 › 同じキーには上書きしない |
| 348 | フォルダに置く保存先 › UUID でないキー（../evil）は、読み書きの前に断る |
| 349 | フォルダに置く保存先 › UUID でないキー（../../etc/passwd）は、読み書きの前に断る |
| 350 | フォルダに置く保存先 › UUID でないキー（a/b）は、読み書きの前に断る |
| 351 | フォルダに置く保存先 › UUID でないキー（not-a-uuid）は、読み書きの前に断る |
| 352 | フォルダに置く保存先 › UUID でないキー（3f2c9a1e-7b4d-4e8a-9c21-5d6f0b8e1a47/../x）は、読み書きの前に断る |

## E2E テスト（Playwright）

### `auth.spec.ts`（E2E・4 件）

| No. | テストケース |
|---|---|
| 353 | ログイン › ログインしていなければ、メモの画面からサインイン画面へ移る |
| 354 | ログイン › 登録するとメモの画面へ移り、ログアウトしてからサインインし直せる |
| 355 | ログイン › メモを開いている間にログインが切れたら、期限切れと出してサインイン画面へ移る |
| 356 | ログイン › パスワードが違えばサインインできず、エラーを出す |

### `comments.spec.ts`（E2E・3 件）

| No. | テストケース |
|---|---|
| 357 | コメント › このメモへのコメントを書くと、ユーザー名と一緒に本文の下に出る。書き直し・削除もできる |
| 358 | コメント › 本文の文字を選んでコメントすると、その文字に印が付き、押すと吹き出しで出る。最後のコメントを消すと印も消える |
| 359 | コメント › ほかのユーザーのメモのコメントは、読むことも書くこともできない（どれも 404） |

### `drag.spec.ts`（E2E・4 件）

| No. | テストケース |
|---|---|
| 360 | メモを右へずらすと、すぐ上のメモの中へ入る。中から出して、別のセクションへも動かせる |
| 361 | 子メモを一番上より上まで動かすと、一番上の親メモになる。親の下へ戻して右へずらすと、また子メモになる |
| 362 | セクションの見出しをドラッグすると、セクションを並べ替えられる |
| 363 | キーボードでも、同じ階層の中で並べ替えられる（Space で持ち上げ、↑ で動かし、Space で置く） |

### `images.spec.ts`（E2E・3 件）

| No. | テストケース |
|---|---|
| 364 | 「/」→「画像」で上げた画像が本文に出て、開き直しても残る。本文には画像の ID だけを保存する |
| 365 | 画像でないファイルは上げられない |
| 366 | ほかのユーザーの画像は、ID を知っていても見られない（404） |

### `isolation.spec.ts`（E2E・1 件）

| No. | テストケース |
|---|---|
| 367 | ほかのユーザーのメモは、見ることも書き換えることも消すこともできない（どれも 404） |

### `memos.spec.ts`（E2E・2 件）

| No. | テストケース |
|---|---|
| 368 | メモ › 新しいメモを作って書くと自動で保存され、再読み込みしても残る |
| 369 | メモ › サイドバーのメニューから削除すると、一覧から消える |

### `search.spec.ts`（E2E・3 件）

| No. | テストケース |
|---|---|
| 370 | 検索 › すべてのメモから探すと、タイトルに当たったメモが先に出て、押すと開く |
| 371 | 検索 › セクションの中だけを探せる。JSON の形を表す言葉には当たらない |
| 372 | 検索 › カタカナとひらがなを区別せずに探せる。当たったところは元の文字のまま色が付く |

### `settings.spec.ts`（E2E・1 件）

| No. | テストケース |
|---|---|
| 373 | 設定でユーザー名を変えると、サイドバーの名前も変わる。メールアドレスは変えられない |
