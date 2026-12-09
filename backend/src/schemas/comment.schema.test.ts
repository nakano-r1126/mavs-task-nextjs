import { describe, expect, it } from 'vitest';
import { CommentParams, CreateCommentBody, UpdateCommentBody } from './comment.schema.js';

const messagesOf = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((issue) => issue.message) ?? [];

describe('コメントの入力のバリデーション（CreateCommentBody / UpdateCommentBody）', () => {
  it('threadId を渡さなければ null（メモ全体へのコメント）', () => {
    expect(CreateCommentBody.parse({ body: '全体的に順調' })).toEqual({ body: '全体的に順調', threadId: null });
  });

  it('threadId に UUID を渡すと、選択箇所へのコメント', () => {
    const threadId = '6f9b7c1e-2a3d-4e5f-8a9b-0c1d2e3f4a5b';
    expect(CreateCommentBody.parse({ body: 'a', threadId })).toEqual({ body: 'a', threadId });
  });

  it('本文の前後の空白は取り除く', () => {
    expect(UpdateCommentBody.parse({ body: '  a  ' })).toEqual({ body: 'a' });
  });

  it.each([
    { label: '空', body: '', message: 'コメントを入力してください' },
    { label: '空白だけ', body: '   ', message: 'コメントを入力してください' },
    { label: '2001 文字', body: 'あ'.repeat(2001), message: 'コメントは 2000 文字以内で入力してください' },
    { label: '数値', body: 1, message: 'コメントは文字列で入力してください' },
  ])('本文が「$label」ならエラー', ({ body, message }) => {
    expect(messagesOf(CreateCommentBody.safeParse({ body }))).toEqual([message]);
  });

  it('本文はちょうど 2000 文字まで書ける', () => {
    expect(CreateCommentBody.safeParse({ body: 'あ'.repeat(2000) }).success).toBe(true);
  });

  it.each([
    { label: 'UUID でない', threadId: 'abc' },
    { label: '数値', threadId: 1 },
  ])('threadId が「$label」ならエラー', ({ threadId }) => {
    expect(messagesOf(CreateCommentBody.safeParse({ body: 'a', threadId }))).toEqual([
      'コメントのまとまりの ID（threadId）は UUID で指定してください',
    ]);
  });

  it('書き直しでは threadId を受け取らない（メモ全体か選択箇所かは変えない）', () => {
    expect(UpdateCommentBody.parse({ body: 'a', threadId: '6f9b7c1e-2a3d-4e5f-8a9b-0c1d2e3f4a5b' })).toEqual({ body: 'a' });
  });
});

describe('URL のパラメーター（CommentParams）', () => {
  it('文字列の ID を数値にする', () => {
    expect(CommentParams.parse({ id: '3', commentId: '5' })).toEqual({ id: 3, commentId: 5 });
  });

  it.each([
    { id: '0', commentId: '5' },
    { id: '3', commentId: 'abc' },
  ])('ID が 1 以上の整数でなければエラー（$id, $commentId）', (params) => {
    expect(CommentParams.safeParse(params).success).toBe(false);
  });
});
