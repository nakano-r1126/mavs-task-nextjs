import prisma from '../../db/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { CommentData, CreateCommentInput, UpdateCommentInput } from '../../schemas/comment.schema.js';
import { NotFoundException, UnauthorizedException } from '../../error.exceptions.js';
import type { TokenPayload } from '../auth/AuthService.js';

// DB から読むときに、書いた人のユーザー名も一緒に取る（コメントに名前を書き写さず、今の名前を出す）
const withAuthor = { author: { select: { id: true, name: true } } } satisfies Prisma.CommentInclude;

type CommentRow = Prisma.CommentGetPayload<{ include: typeof withAuthor }>;

// DB の行を API の形に変える（日時は ISO 形式の文字列にする）
const toCommentData = (row: CommentRow): CommentData => ({
  id: row.id,
  articleId: row.articleId,
  threadId: row.threadId,
  body: row.body,
  author: row.author,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

/**
 * メモへのコメントのサービス
 * 今はメモの持ち主だけがコメントできる（個人利用）。「このユーザーは、このメモにコメントできるか」は findCommentableArticle の 1 か所だけで決める
 * （メモの共有を足すときは、ここを「持ち主か、コメントできる権限で共有された人か」に変えればよい）
 */
class CommentService {
  private userIdOf(payload: TokenPayload | undefined): number {
    if (!payload) throw new UnauthorizedException();
    return payload.userId;
  }

  /**
   * コメントできるメモか確かめる。ないメモ・他人のメモは、どちらも 404（メモの API と同じく、他人のメモがあることを教えない）
   */
  private async findCommentableArticle(payload: TokenPayload | undefined, articleId: number): Promise<void> {
    const article = await prisma.article.findFirst({
      where: { id: articleId, authorId: this.userIdOf(payload) },
      select: { id: true },
    });
    if (!article) throw new NotFoundException('メモが見つかりません');
  }

  /**
   * 自分が書いたコメントを 1 件探す。メモを確かめたうえで、そのメモの、自分のコメントだけ（ほかのメモの ID を混ぜても見つからない）
   */
  private async findOwnComment(
    payload: TokenPayload | undefined,
    articleId: number,
    commentId: number
  ): Promise<CommentRow> {
    await this.findCommentableArticle(payload, articleId);
    const row = await prisma.comment.findFirst({
      where: { id: commentId, articleId, authorId: this.userIdOf(payload) },
      include: withAuthor,
    });
    if (!row) throw new NotFoundException('コメントが見つかりません');
    return row;
  }

  /**
   * メモのコメントの一覧（メモ全体へのコメントも、選択箇所へのコメントも、書いた順に。画面が threadId で分ける）
   */
  async list(payload: TokenPayload | undefined, articleId: number): Promise<CommentData[]> {
    await this.findCommentableArticle(payload, articleId);
    const rows = await prisma.comment.findMany({
      where: { articleId },
      include: withAuthor,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toCommentData);
  }

  /**
   * 作成。threadId が null ならメモ全体へのコメント、UUID なら選択箇所へのコメント（同じ threadId なら返信）
   */
  async create(payload: TokenPayload | undefined, articleId: number, input: CreateCommentInput): Promise<CommentData> {
    await this.findCommentableArticle(payload, articleId);
    const row = await prisma.comment.create({
      data: { articleId, authorId: this.userIdOf(payload), threadId: input.threadId, body: input.body },
      include: withAuthor,
    });
    return toCommentData(row);
  }

  /**
   * 書き直す（自分のコメントだけ。本文だけを変える）
   */
  async update(
    payload: TokenPayload | undefined,
    articleId: number,
    commentId: number,
    input: UpdateCommentInput
  ): Promise<CommentData> {
    await this.findOwnComment(payload, articleId, commentId);
    const row = await prisma.comment.update({
      where: { id: commentId },
      data: { body: input.body },
      include: withAuthor,
    });
    return toCommentData(row);
  }

  /**
   * 削除（自分のコメントだけ）。消したコメントを返す
   */
  async delete(payload: TokenPayload | undefined, articleId: number, commentId: number): Promise<CommentData> {
    const row = await this.findOwnComment(payload, articleId, commentId);
    await prisma.comment.delete({ where: { id: commentId } });
    return toCommentData(row);
  }
}

export default CommentService;
