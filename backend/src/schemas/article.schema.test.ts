import { describe, expect, it } from 'vitest';
import { ArticleParams, CreateArticleBody, ReorderArticlesBody, UpdateArticleBody } from './article.schema.js';

// メモの入力のバリデーション（ルールの細部）。API がこのスキーマを使っているか・出力の形は、API テストで確かめる

describe('メモの作成・更新の入力のバリデーション（CreateArticleBody / UpdateArticleBody）', () => {
  // 作成と更新は同じ入力なので、両方に同じテストを流す
  describe.each([
    { name: 'CreateArticleBody', schema: CreateArticleBody },
    { name: 'UpdateArticleBody', schema: UpdateArticleBody },
  ])('$name', ({ schema }) => {
    it('タイトルと本文があれば通る', () => {
      expect(schema.parse({ title: '買い物リスト', content: '牛乳' })).toEqual({
        title: '買い物リスト',
        content: '牛乳',
      });
    });

    it('タイトルの前後の空白は取り除く', () => {
      expect(schema.parse({ title: '  買い物リスト  ', content: '' }).title).toBe('買い物リスト');
    });

    it('本文は空でもよい', () => {
      expect(schema.safeParse({ title: 'a', content: '' }).success).toBe(true);
    });

    it.each([
      { label: '空', title: '' },
      { label: '空白だけ', title: '   ' },
    ])('タイトルが「$label」でも通り、空の文字列になる（画面では「無題」と表示する）', ({ title }) => {
      expect(schema.parse({ title, content: '' }).title).toBe('');
    });

    it('タイトルは 255 文字まで通り、256 文字ならエラー', () => {
      expect(schema.safeParse({ title: 'あ'.repeat(255), content: '' }).success).toBe(true);
      const result = schema.safeParse({ title: 'あ'.repeat(256), content: '' });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe('タイトルは 255 文字以内で入力してください');
    });

    it('タイトルや本文がない・文字列でないならエラー', () => {
      expect(schema.safeParse({ content: '' }).success).toBe(false);
      expect(schema.safeParse({ title: 'a' }).success).toBe(false);
      expect(schema.safeParse({ title: 1, content: '' }).success).toBe(false);
    });

    it('id や authorId を送っても受け取らない（クライアントに決めさせない）', () => {
      expect(schema.parse({ title: 'a', content: '', id: 99, authorId: 2 })).toEqual({ title: 'a', content: '' });
    });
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
  it('ID の配列なら通る（空でもよい：メモが 1 件もないとき）', () => {
    expect(ReorderArticlesBody.parse({ ids: [3, 1, 2] })).toEqual({ ids: [3, 1, 2] });
    expect(ReorderArticlesBody.parse({ ids: [] })).toEqual({ ids: [] });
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
