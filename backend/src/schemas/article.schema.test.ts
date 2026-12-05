import { describe, expect, it } from 'vitest';
import { ArticleParams, CreateArticleBody, UpdateArticleBody } from './article.schema.js';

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
    ])('タイトルが「$label」ならエラー（タイトルを入力してください）', ({ title }) => {
      const result = schema.safeParse({ title, content: '' });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe('タイトルを入力してください');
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
