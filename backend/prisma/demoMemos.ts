import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../src/generated/prisma/client.js';

/**
 * 発表・お試し用のメモ（sample@test.com に入れる）
 * - セクション・メモの中のメモ・いろいろなブロック・ページへのリンクを、開いてすぐ見せられるようにする
 * - 本文は、画面のエディター（BlockNote）が保存するのと同じ、ブロックの配列で入れる（列は JSONB）
 *   ブロックの ID や、書かなかった設定（文字の色など）は、エディターが開いたときに補う
 * - 画像と YouTube の動画は入れない（画像はファイルが要り、YouTube は開いたときに外へ取りに行くため）
 * - コメントも入れる（このメモへのコメントと、本文の選択箇所へのコメント。選択箇所は、画面と同じく文字の書式 commentThread に thread_id を書く）
 */

// ---- 本文のブロックを作る部品 ----

type Styles = {
  bold?: true;
  italic?: true;
  underline?: true;
  strike?: true;
  code?: true;
  textColor?: string;
  backgroundColor?: string;
  // 選択箇所へのコメントの印（値は comments.thread_id）
  commentThread?: string;
};
type Inline = { type: 'text'; text: string; styles: Styles } | { type: 'pageLink'; props: { memoId: number } };
type Block = {
  type: string;
  props?: Record<string, string | number | boolean>;
  content?: Inline[] | string | { type: 'tableContent'; rows: { cells: Inline[][] }[] };
  children?: Block[];
};

// 文の中身：文字列はそのままの文字、Inline はそのまま（太字やページへのリンク）
// 空の文字は入れない（エディターは空の文字のかたまりを受け付けず、開けなくなるため。空の行は、中身のないブロックにする）
type Part = string | Inline;
const inline = (parts: Part[]): Inline[] =>
  parts
    .filter((part) => part !== '')
    .map((part) => (typeof part === 'string' ? { type: 'text', text: part, styles: {} } : part));

const b = (text: string): Inline => ({ type: 'text', text, styles: { bold: true } });
const color = (text: string, textColor: string): Inline => ({ type: 'text', text, styles: { textColor } });
const marker = (text: string): Inline => ({ type: 'text', text, styles: { backgroundColor: 'yellow' } });
const code = (text: string): Inline => ({ type: 'text', text, styles: { code: true } });

const p = (...parts: Part[]): Block => ({ type: 'paragraph', content: inline(parts) });
const h = (level: 1 | 2 | 3, text: string): Block => ({ type: 'heading', props: { level }, content: inline([text]) });
const li = (parts: Part[], children: Block[] = []): Block => ({ type: 'bulletListItem', content: inline(parts), children });
const ol = (...parts: Part[]): Block => ({ type: 'numberedListItem', content: inline(parts) });
const todo = (checked: boolean, parts: Part[], children: Block[] = []): Block => ({
  type: 'checkListItem',
  props: { checked },
  content: inline(parts),
  children,
});
const toggle = (title: string, children: Block[]): Block => ({ type: 'toggleListItem', content: inline([title]), children });
const quote = (...parts: Part[]): Block => ({ type: 'quote', content: inline(parts) });
const codeBlock = (language: string, text: string): Block => ({ type: 'codeBlock', props: { language }, content: text });
const table = (rows: string[][]): Block => ({
  type: 'table',
  content: { type: 'tableContent', rows: rows.map((row) => ({ cells: row.map((cell) => inline([cell])) })) },
});
const divider = (): Block => ({ type: 'divider' });

// ---- メモの木 ----

// 本文を作るときに使える部品
type BodyTools = {
  // link(key) でリンク先のメモへのリンクを作れる
  link: (key: string) => Inline;
  // commented(text, threadKey) で、選択箇所へのコメントの印を付けた文字を作れる（コメントは comments の threadKey で書く）
  commented: (text: string, threadKey: string) => Inline;
};

// コメント。threadKey がなければ「このメモへのコメント」、あれば本文の同じ threadKey の印の箇所へのコメント（2 つ目からは返信）
type DemoComment = { body: string; threadKey?: string };

// key：ページへのリンクで、ほかのメモを指すための名前（DB の ID は作るまで分からないため）
type DemoMemo = {
  key: string;
  title: string;
  body: (tools: BodyTools) => Block[];
  // 書いた順に並べる
  comments?: DemoComment[];
  children?: DemoMemo[];
};

type DemoSection = { name: string | null; memos: DemoMemo[] };

const sections: DemoSection[] = [
  {
    // 一番上の「メモ」（セクションの行を持たない置き場所）
    name: null,
    memos: [
      {
        key: 'welcome',
        title: 'はじめに：このアプリでできること',
        body: ({ link }) => [
          p('ようこそ。左のサイドバーでメモを選び、右でそのまま書けます。', b('保存ボタンはありません'), '（入力が止まると自動で保存します）。'),
          h(2, 'メモを作る・整理する'),
          li(['「＋ 新しいメモ」で、すぐに書き始められます']),
          li(['行の「＋」で、メモの中にメモを作れます（何段でも）'], [li(['例：', link('projectA'), ' の中に会議メモ'])]),
          li(['行をドラッグすると並べ替えられます。キーボードなら Space を押したまま ↑↓']),
          li(['「…」のメニューから、別の場所へ移動・削除できます']),
          h(2, '本文の書き方'),
          li([code('/'), ' でブロックの種類を選べます（見出し・チェックリスト・表・コード・折りたたみ など）']),
          li([code('# '), ' や ', code('- '), ' などのマークダウンの書き方でも変わります']),
          li([code('@'), ' を打つと、ほかのメモへのリンクを入れられます（例：', link('todo'), '）']),
          li(['スクリーンショットは、空の行にそのまま貼れます（⌘V）']),
          h(2, '探す'),
          p(b('⌘K'), ' で検索の欄へ。タイトルと本文から探し、当たったところに ', marker('色'), ' が付きます。'),
          quote('いろいろなブロックの例は ', link('blocks'), ' にあります'),
        ],
      },
      {
        key: 'todo',
        title: '今日のやること',
        body: ({ commented }) => [
          todo(true, ['メールを確認する']),
          todo(true, ['発表の資料を見直す']),
          todo(false, [color('デモの流れを通しで練習する', 'red')]),
          todo(false, [commented('質問されそうなこと', 'questions'), 'をまとめる'], [
            todo(false, ['技術選定の理由']),
            todo(false, ['難しかったところ']),
          ]),
          todo(false, ['早めに', commented('寝る', 'sleep')]),
        ],
        comments: [
          { body: 'デモは 2 回通しで練習しておくと安心。1 回目は時間を計る' },
          { threadKey: 'questions', body: 'AI に書かせたコードを、自分で説明できるかも聞かれそう' },
          { threadKey: 'questions', body: '→ 設計の意図を docs/decisions.md で見直しておく' },
          { threadKey: 'sleep', body: '23 時までに寝る' },
        ],
      },
      {
        key: 'blocks',
        title: 'ブロックの見本',
        body: () => [
          h(1, '見出し 1'),
          h(2, '見出し 2'),
          h(3, '見出し 3'),
          p('普通の文。', b('太字'), '、', { type: 'text', text: '斜体', styles: { italic: true } }, '、', { type: 'text', text: '下線', styles: { underline: true } }, '、', { type: 'text', text: '打ち消し', styles: { strike: true } }, '、', code('コード'), '。'),
          p(color('文字の色', 'blue'), ' と ', marker('背景の色'), ' も付けられます。'),
          li(['箇条書き'], [li(['Tab で字下げ（中に入れる）'], [li(['何段でも'])])]),
          ol('番号付きリスト'),
          ol('2 つ目'),
          todo(false, ['チェックリスト']),
          toggle('折りたたみ（▶ を押すと開く）', [p('隠れていた中身です。')]),
          quote('引用'),
          table([
            ['項目', '内容'],
            ['表', '「/」→「表」で作れます'],
            ['セル', 'Tab で次のセルへ'],
          ]),
          codeBlock('typescript', "const greet = (name: string) => `こんにちは、${name} さん`;"),
          divider(),
          p('区切り線の下の文。'),
        ],
      },
      {
        key: 'shopping',
        title: '買い物リスト',
        body: () => [
          h(3, 'スーパー'),
          todo(false, ['牛乳']),
          todo(true, ['卵']),
          todo(false, ['パン']),
          h(3, 'ドラッグストア'),
          todo(false, ['歯みがき粉']),
        ],
      },
    ],
  },
  {
    name: '仕事',
    memos: [
      {
        key: 'projectA',
        title: 'プロジェクト A',
        body: ({ link }) => [
          p('社内向けの在庫管理の画面を作り直すプロジェクト。'),
          h(2, 'リンク'),
          li([link('meetings')]),
          li([link('tasks')]),
          li([link('spec')]),
          h(2, '体制'),
          table([
            ['役割', '人数'],
            ['フロントエンド', '2'],
            ['バックエンド', '2'],
            ['デザイン', '1'],
          ]),
        ],
        children: [
          {
            key: 'meetings',
            title: '会議メモ',
            body: ({ link }) => [p('定例は毎週月曜 10:00。新しい回は上に足す。'), li([link('meeting1208')]), li([link('meeting1201')])],
            children: [
              {
                key: 'meeting1208',
                title: '12/8 定例',
                body: ({ link, commented }) => [
                  h(2, '決まったこと'),
                  li(['一覧の画面は', commented('来週まで', 'deadline'), 'にレビューに出す']),
                  li(['検索は ', b('API ではなく画面で'), ' 行う（件数が少ないため）']),
                  h(2, '次までにやること'),
                  todo(false, ['一覧の画面の PR を出す（担当：中村）']),
                  todo(false, ['テストのデータを用意する（担当：佐藤）']),
                  p('前回：', link('meeting1201')),
                ],
                comments: [
                  { body: '次の定例で、テストのデータの進み具合を確認する' },
                  { threadKey: 'deadline', body: '来週のいつまで？' },
                  { threadKey: 'deadline', body: '12/12（金）の夕方まで、で決まり' },
                ],
              },
              {
                key: 'meeting1201',
                title: '12/1 定例',
                body: () => [
                  h(2, '決まったこと'),
                  li(['画面の色はティールを基本にする']),
                  li(['ログインは Cookie で持つ']),
                  toggle('話し合ったが決めなかったこと', [li(['スマートフォンの幅の見た目（あとで）'])]),
                ],
              },
            ],
          },
          {
            key: 'tasks',
            title: 'タスク一覧',
            body: () => [
              table([
                ['タスク', '担当', '期限', '状態'],
                ['一覧の画面', '中村', '12/12', '作業中'],
                ['検索', '中村', '12/15', 'まだ'],
                ['API の認証', '佐藤', '12/10', '完了'],
                ['テストのデータ', '佐藤', '12/11', '作業中'],
              ]),
              p(color('期限が近いものから片付ける', 'red'), '。'),
            ],
          },
          {
            key: 'spec',
            title: '仕様メモ',
            body: () => [
              h(2, '在庫の API'),
              p(code('GET /items'), ' で一覧、', code('PUT /items/:id'), ' で更新。'),
              codeBlock('json', '{\n  "id": 1,\n  "name": "ボールペン",\n  "stock": 120\n}'),
              toggle('エラーのとき', [li(['見つからない：404']), li(['入力が正しくない：400'])]),
            ],
          },
        ],
      },
      {
        key: 'template',
        title: '議事録のテンプレート',
        body: () => [
          p(b('日時：'), ''),
          p(b('参加者：'), ''),
          h(2, '議題'),
          ol(''),
          h(2, '決まったこと'),
          li(['']),
          h(2, '次までにやること'),
          todo(false, ['']),
        ],
      },
    ],
  },
  {
    name: '学習',
    memos: [
      {
        key: 'typescript',
        title: 'TypeScript のメモ',
        body: ({ link }) => [
          h(2, 'よく使う型'),
          li([code('Partial<T>'), '：すべての項目を省略できる型にする']),
          li([code('Pick<T, K>'), '：一部の項目だけを取り出す']),
          li([code('Record<K, V>'), '：キーと値の型を決めたオブジェクト']),
          p('詳しくは ', link('narrowing')),
        ],
        children: [
          {
            key: 'narrowing',
            title: '型の絞り込み',
            body: () => [
              p(code('as'), ' で型を言い張るのではなく、確かめてから使う。'),
              codeBlock(
                'typescript',
                "const isRecord = (value: unknown): value is Record<string, unknown> =>\n  typeof value === 'object' && value !== null && !Array.isArray(value);"
              ),
              quote('入力は zod で検証すると、型も一緒に付く'),
            ],
          },
        ],
      },
      {
        key: 'words',
        title: '英単語',
        body: () => [
          table([
            ['単語', '意味', '例'],
            ['idempotent', '何度やっても同じ結果になる', 'PUT は idempotent'],
            ['deprecated', '使わないほうがよい（古い）', 'This API is deprecated'],
            ['debounce', '続けて起きたら最後の 1 回だけ動かす', '自動保存'],
          ]),
        ],
      },
      {
        key: 'books',
        title: '読みたい本',
        body: () => [
          todo(true, ['設計の入門書']),
          todo(false, ['テストの書き方の本']),
          todo(false, ['データベースの基本']),
        ],
      },
    ],
  },
  {
    name: '趣味',
    memos: [
      {
        key: 'trip',
        title: '旅行の計画',
        body: ({ link }) => [
          p('3 月に 2 泊 3 日で京都へ。'),
          li([link('tripDay1')]),
          li([link('tripDay2')]),
          h(2, '予算'),
          table([
            ['項目', '金額'],
            ['新幹線（往復）', '28,000 円'],
            ['宿（2 泊）', '24,000 円'],
            ['食事・観光', '20,000 円'],
          ]),
        ],
        children: [
          {
            key: 'tripDay1',
            title: '1 日目',
            body: () => [ol('朝に出発'), ol('昼：駅の近くでお昼'), ol('午後：お寺を回る'), ol('夜：宿で休む')],
          },
          {
            key: 'tripDay2',
            title: '2 日目',
            body: () => [ol('朝：早めに出て、混む前に有名な場所へ'), ol('昼：甘いもの'), ol('夕方：お土産を買う')],
          },
        ],
      },
      {
        key: 'recipes',
        title: 'レシピ',
        body: ({ link }) => [li([link('curry')])],
        children: [
          {
            key: 'curry',
            title: 'カレー',
            body: () => [
              h(3, '材料（4 人分）'),
              li(['玉ねぎ 2 個']),
              li(['にんじん 1 本']),
              li(['じゃがいも 2 個']),
              li(['肉 300g']),
              li(['カレーのルー 半箱']),
              h(3, '作り方'),
              ol('野菜と肉を切る'),
              ol('炒めてから水を入れ、20 分煮る'),
              ol('火を止めてルーを溶かし、さらに 10 分煮る'),
              p(color('玉ねぎはよく炒めると甘くなる', 'orange')),
            ],
          },
        ],
      },
      {
        key: 'movies',
        title: '見たい映画',
        body: () => [todo(true, ['SF の名作']), todo(false, ['話題のアニメ映画']), todo(false, ['昔のミステリー'])],
      },
    ],
  },
];

/**
 * ユーザーに見本のメモを入れる。セクションは一番下に、メモは決めた順に並べる
 * 先にメモをすべて作ってから本文とコメントを入れる（ページへのリンク・コメントに、作ったメモの ID が要るため）
 * @returns 作ったメモの数
 */
export const createDemoMemos = async (prisma: PrismaClient, authorId: number): Promise<number> => {
  const ids = new Map<string, number>();
  const created: { id: number; memo: DemoMemo }[] = [];

  const createMemos = async (memos: DemoMemo[], parentId: number | null, sectionId: number | null) => {
    for (const [position, memo] of memos.entries()) {
      // 中のメモにはセクションを入れない（親についていく決まり）
      const article = await prisma.article.create({
        data: { title: memo.title, content: [], position, parentId, sectionId: parentId ? null : sectionId, authorId },
      });
      ids.set(memo.key, article.id);
      created.push({ id: article.id, memo });
      await createMemos(memo.children ?? [], article.id, null);
    }
  };

  for (const [position, section] of sections.entries()) {
    const sectionId = section.name
      ? (await prisma.section.create({ data: { name: section.name, position, authorId } })).id
      : null;
    await createMemos(section.memos, null, sectionId);
  }

  const link = (key: string): Inline => {
    const memoId = ids.get(key);
    if (memoId === undefined) throw new Error(`見本のメモ ${key} がありません`);
    return { type: 'pageLink', props: { memoId } };
  };
  for (const { id, memo } of created) {
    // 選択箇所へのコメントの thread_id は、メモごとに threadKey から作る（画面と同じく UUID）
    const threadIds = new Map<string, string>();
    const threadIdOf = (threadKey: string) => {
      const threadId = threadIds.get(threadKey) ?? randomUUID();
      threadIds.set(threadKey, threadId);
      return threadId;
    };
    const commented = (text: string, threadKey: string): Inline => ({
      type: 'text',
      text,
      styles: { commentThread: threadIdOf(threadKey) },
    });
    await prisma.article.update({ where: { id }, data: { content: memo.body({ link, commented }) } });

    for (const comment of memo.comments ?? []) {
      // 本文に印のない threadKey は書き間違い（本文から消えた箇所へのコメントになってしまう）
      if (comment.threadKey && !threadIds.has(comment.threadKey)) {
        throw new Error(`見本のメモ ${memo.key} の本文に、コメントの箇所 ${comment.threadKey} がありません`);
      }
      await prisma.comment.create({
        data: {
          articleId: id,
          authorId,
          threadId: comment.threadKey ? threadIdOf(comment.threadKey) : null,
          body: comment.body,
        },
      });
    }
  }
  return created.length;
};
