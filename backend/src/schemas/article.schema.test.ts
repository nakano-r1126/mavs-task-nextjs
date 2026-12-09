import { describe, expect, it } from 'vitest';
import {
  ArticleParams,
  CreateArticleBody,
  MoveArticleBody,
  ReorderArticlesBody,
  UpdateArticleBody,
} from './article.schema.js';

// メモの入力のバリデーション（ルールの細部）。API がこのスキーマを使っているか・出力の形は、API テストで確かめる

// 本文のブロックの例（画面のエディターが保存する形）
const milk = [{ type: 'checkListItem', props: { checked: false }, content: [{ type: 'text', text: '牛乳', styles: {} }] }];

describe('メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody）', () => {
  // 作成と更新は同じ入力なので、両方に同じテストを流す
  describe.each([
    { name: 'CreateArticleBody', schema: CreateArticleBody },
    { name: 'UpdateArticleBody', schema: UpdateArticleBody },
  ])('$name', ({ schema }) => {
    it('タイトルと本文（ブロックの配列）があれば通る', () => {
      expect(schema.parse({ title: '買い物リスト', content: milk })).toMatchObject({
        title: '買い物リスト',
        content: milk,
      });
    });

    it('タイトルの前後の空白は取り除く', () => {
      expect(schema.parse({ title: '  買い物リスト  ', content: [] }).title).toBe('買い物リスト');
    });

    it('本文は空（[]）でもよい', () => {
      expect(schema.safeParse({ title: 'a', content: [] }).success).toBe(true);
    });

    it('ブロックの type 以外の項目（props・中の文字・入れ子の children）は、手を加えずにすべて受け取る', () => {
      const content = [
        {
          type: 'bulletListItem',
          id: 'abc',
          props: { textColor: 'red', level: 2, checked: false, empty: null },
          content: [{ type: 'text', text: '  牛乳  ', styles: { bold: true } }],
          children: [{ type: 'paragraph', content: [], children: [] }],
        },
      ];
      expect(schema.parse({ title: 'a', content }).content).toEqual(content);
    });

    it('前の形（マークダウン）の文字列も、空白も含めて手を加えずに受け取る', () => {
      const content = ' # 買い物\n- 牛乳  \n';
      expect(schema.parse({ title: 'a', content }).content).toBe(content);
    });

    it.each([
      { label: '数値', content: 1 },
      { label: 'null', content: null },
      { label: 'オブジェクト（配列でない）', content: { type: 'paragraph' } },
      { label: 'type のないブロック', content: [{ content: '牛乳' }] },
      { label: 'type が文字列でないブロック', content: [{ type: 1 }] },
      { label: 'ブロックでない値の入った配列', content: ['牛乳'] },
    ])('本文が「$label」ならエラー', ({ content }) => {
      expect(schema.safeParse({ title: 'a', content }).success).toBe(false);
    });

    it.each([
      { label: '空', title: '' },
      { label: '空白だけ', title: '   ' },
    ])('タイトルが「$label」でも通り、空の文字列になる（画面では「無題」と表示する）', ({ title }) => {
      expect(schema.parse({ title, content: [] }).title).toBe('');
    });

    it('タイトルは 255 文字まで通り、256 文字ならエラー', () => {
      expect(schema.safeParse({ title: 'あ'.repeat(255), content: [] }).success).toBe(true);
      const result = schema.safeParse({ title: 'あ'.repeat(256), content: [] });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe('タイトルは 255 文字以内で入力してください');
    });

    it('タイトルや本文がない・文字列でないならエラー', () => {
      expect(schema.safeParse({ content: [] }).success).toBe(false);
      expect(schema.safeParse({ title: 'a' }).success).toBe(false);
      expect(schema.safeParse({ title: 1, content: [] }).success).toBe(false);
    });

    it('id や authorId を送っても受け取らない（クライアントに決めさせない）', () => {
      const parsed = schema.parse({ title: 'a', content: [], id: 99, authorId: 2 });
      expect(parsed).not.toHaveProperty('id');
      expect(parsed).not.toHaveProperty('authorId');
    });
  });

  it('作成では親のメモを指定できる。指定しなければ一番上の階層（null）', () => {
    expect(CreateArticleBody.parse({ title: 'a', content: [], parentId: 5 }).parentId).toBe(5);
    expect(CreateArticleBody.parse({ title: 'a', content: [] }).parentId).toBeNull();
    expect(CreateArticleBody.parse({ title: 'a', content: [], parentId: null }).parentId).toBeNull();
    // セクションは、指定しなければ「メモ」（null）
    expect(CreateArticleBody.parse({ title: 'a', content: [] }).sectionId).toBeNull();
    expect(CreateArticleBody.parse({ title: 'a', content: [], sectionId: 7 }).sectionId).toBe(7);
  });

  it.each([[0], [-1], [1.5], ['5']])('作成の親のメモの ID が %s ならエラー', (parentId) => {
    expect(CreateArticleBody.safeParse({ title: 'a', content: [], parentId }).success).toBe(false);
  });

  it('更新では親のメモを受け取らない（移動は別の API）', () => {
    expect(UpdateArticleBody.parse({ title: 'a', content: [], parentId: 5 })).not.toHaveProperty('parentId');
  });
});

describe('URL の /:id のバリデーション（ArticleParams）', () => {
  it('数字の文字列を数値にする', () => {
    expect(ArticleParams.parse({ id: '5' })).toEqual({ id: 5 });
  });

  it.each([['abc'], ['0'], ['-1'], ['1.5'], ['']])('"%s" はエラー', (id) => {
    expect(ArticleParams.safeParse({ id }).success).toBe(false);
  });
});

describe('並べ替えの入力のバリデーション（ReorderArticlesBody）', () => {
  it('ID の配列なら通る（空でもよい：メモが 1 件もないとき）。親を指定しなければ一番上の階層（null）', () => {
    expect(ReorderArticlesBody.parse({ ids: [3, 1, 2] })).toEqual({ parentId: null, sectionId: null, ids: [3, 1, 2] });
    expect(ReorderArticlesBody.parse({ ids: [] })).toEqual({ parentId: null, sectionId: null, ids: [] });
    expect(ReorderArticlesBody.parse({ parentId: 5, ids: [3] })).toEqual({ parentId: 5, sectionId: null, ids: [3] });
    expect(ReorderArticlesBody.parse({ sectionId: 7, ids: [3] })).toEqual({ parentId: null, sectionId: 7, ids: [3] });
  });

  it('同じ ID が 2 回入っていたらエラー', () => {
    const result = ReorderArticlesBody.safeParse({ ids: [1, 2, 1] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('同じメモの ID が 2 回以上入っています');
  });

  it.each([
    { label: '0', ids: [0] },
    { label: '負の数', ids: [-1] },
    { label: '小数', ids: [1.5] },
    { label: '文字列', ids: ['1'] },
  ])('ID が $label ならエラー', ({ ids }) => {
    expect(ReorderArticlesBody.safeParse({ ids }).success).toBe(false);
  });

  it('ids がない・配列でないならエラー', () => {
    expect(ReorderArticlesBody.safeParse({}).success).toBe(false);
    expect(ReorderArticlesBody.safeParse({ ids: 1 }).success).toBe(false);
  });

  it('1000 件までは通り、1001 件ならエラー', () => {
    const ids = [...Array(1001).keys()].map((i) => i + 1);
    expect(ReorderArticlesBody.safeParse({ ids: ids.slice(0, 1000) }).success).toBe(true);
    expect(ReorderArticlesBody.safeParse({ ids }).success).toBe(false);
  });
});

describe('移動の入力のバリデーション（MoveArticleBody）', () => {
  it('親（null なら一番上の階層）と位置なら通る。位置を指定しなければ 0（一番上）', () => {
    expect(MoveArticleBody.parse({ parentId: 5, index: 2 })).toEqual({ parentId: 5, sectionId: null, index: 2 });
    expect(MoveArticleBody.parse({ parentId: null })).toEqual({ parentId: null, sectionId: null, index: 0 });
    expect(MoveArticleBody.parse({ parentId: null, sectionId: 7 })).toEqual({ parentId: null, sectionId: 7, index: 0 });
  });

  it('親は省略できない（一番上の階層へ動かすときも null を送る。送り忘れで一番上に動かないように）', () => {
    expect(MoveArticleBody.safeParse({ index: 0 }).success).toBe(false);
  });

  it.each([
    { label: '親の ID が 0', body: { parentId: 0 } },
    { label: 'セクションの ID が 0', body: { parentId: null, sectionId: 0 } },
    { label: '位置が負の数', body: { parentId: null, index: -1 } },
    { label: '位置が小数', body: { parentId: null, index: 0.5 } },
  ])('$label ならエラー', ({ body }) => {
    expect(MoveArticleBody.safeParse(body).success).toBe(false);
  });
});
