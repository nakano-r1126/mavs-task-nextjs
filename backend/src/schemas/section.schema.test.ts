import { describe, expect, it } from 'vitest';
import { CreateSectionBody, ReorderSectionsBody, SectionParams, UpdateSectionBody } from './section.schema.js';

describe.each([
  { name: 'CreateSectionBody', schema: CreateSectionBody },
  { name: 'UpdateSectionBody', schema: UpdateSectionBody },
])('$name', ({ schema }) => {
  it('名前があれば通る。前後の空白は取り除く', () => {
    expect(schema.parse({ name: '  仕事  ' })).toEqual({ name: '仕事' });
  });

  it.each([
    { label: '空', name: '' },
    { label: '空白だけ', name: '   ' },
  ])('名前が「$label」ならエラー（見出しが見分けられないため）', ({ name }) => {
    const result = schema.safeParse({ name });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('セクションの名前を入力してください');
  });

  it('名前は 255 文字まで', () => {
    expect(schema.safeParse({ name: 'あ'.repeat(255) }).success).toBe(true);
    const result = schema.safeParse({ name: 'あ'.repeat(256) });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('セクションの名前は 255 文字以内で入力してください');
  });

  it('名前がない・文字列でないならエラー', () => {
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ name: 1 }).success).toBe(false);
  });

  it('id や authorId を送っても受け取らない', () => {
    expect(schema.parse({ name: '仕事', id: 99, authorId: 2 })).toEqual({ name: '仕事' });
  });
});

describe('並べ替えの入力のバリデーション（ReorderSectionsBody）', () => {
  it('ID の配列なら通る（空でもよい：セクションが 1 つもないとき）', () => {
    expect(ReorderSectionsBody.parse({ ids: [2, 1] })).toEqual({ ids: [2, 1] });
    expect(ReorderSectionsBody.parse({ ids: [] })).toEqual({ ids: [] });
  });

  it.each([
    { label: '同じ ID が 2 回', ids: [1, 1] },
    { label: 'ID が 0', ids: [0] },
    { label: 'ID が文字列', ids: ['1'] },
  ])('「$label」ならエラー', ({ ids }) => {
    expect(ReorderSectionsBody.safeParse({ ids }).success).toBe(false);
  });
});

describe('URL の id（SectionParams）', () => {
  it('数字の文字列を数値にする', () => {
    expect(SectionParams.parse({ id: '3' })).toEqual({ id: 3 });
  });

  it.each([['0'], ['abc'], ['1.5']])('%s ならエラー', (id) => {
    expect(SectionParams.safeParse({ id }).success).toBe(false);
  });
});
