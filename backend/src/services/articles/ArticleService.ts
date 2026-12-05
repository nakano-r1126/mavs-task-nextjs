import prisma from '../../db/prisma.js';
import type { Article, Prisma } from '../../generated/prisma/client.js';
import type { ArticleData, ArticleInput } from '../../schemas/article.schema.js';
import { NotFoundException, UnauthorizedException } from '../../error.exceptions.js';
import type { TokenPayload } from '../auth/AuthService.js';

// DB の行を API の形に変える（authorId は返さない。日時は ISO 形式の文字列にする）
const toArticleData = (row: Article): ArticleData => ({
  id: row.id,
  title: row.title,
  content: row.content,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

/**
 * メモのサービス。どのメソッドも、ログイン中のユーザー（トークンのユーザー ID）のメモだけを扱う
 */
class ArticleService {
  /**
   * ログイン中のユーザーの ID を取り出す
   * authenticate を通ったルートなら必ずトークンの中身があるが、型の上ではないこともあるので確かめる
   */
  private userIdOf(payload: TokenPayload | undefined): number {
    if (!payload) throw new UnauthorizedException();
    return payload.userId;
  }

  /**
   * 「ログイン中のユーザーのメモ」という条件を作る（一覧用のインデックス (author_id, updated_at) がそのまま使える）
   */
  private ownedBy(payload: TokenPayload | undefined): Prisma.ArticleWhereInput {
    return { authorId: this.userIdOf(payload) };
  }

  /**
   * 自分のメモを 1 件探す。ないとき・他人のメモのときは 404（他人のメモがあることを教えないため、どちらも同じ）
   */
  private async findOwned(payload: TokenPayload | undefined, id: number): Promise<Article> {
    const row = await prisma.article.findFirst({ where: { id, ...this.ownedBy(payload) } });
    if (!row) throw new NotFoundException('メモが見つかりません');
    return row;
  }

  /**
   * 一覧（作成日時の新しい順。新しく作ったメモが一番上に来る）
   * 更新日時の順にしないのは、自動保存のたびに一覧の並びが動いてしまうため
   */
  async list(payload: TokenPayload | undefined): Promise<ArticleData[]> {
    const rows = await prisma.article.findMany({
      where: this.ownedBy(payload),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toArticleData);
  }

  /**
   * 1 件取得
   */
  async get(payload: TokenPayload | undefined, id: number): Promise<ArticleData> {
    return toArticleData(await this.findOwned(payload, id));
  }

  /**
   * 作成。作者はトークンのユーザーにする（クライアントには決めさせない）
   */
  async create(payload: TokenPayload | undefined, input: ArticleInput): Promise<ArticleData> {
    const row = await prisma.article.create({
      data: { title: input.title, content: input.content, authorId: this.userIdOf(payload) },
    });
    return toArticleData(row);
  }

  /**
   * 更新。自分のメモであることを確かめてから、タイトルと本文を置き換える
   */
  async update(payload: TokenPayload | undefined, id: number, input: ArticleInput): Promise<ArticleData> {
    await this.findOwned(payload, id);
    const row = await prisma.article.update({
      where: { id },
      data: { title: input.title, content: input.content },
    });
    return toArticleData(row);
  }

  /**
   * 削除。自分のメモであることを確かめてから消し、消したメモを返す（画面で「〇〇を削除しました」と出せるように）
   */
  async delete(payload: TokenPayload | undefined, id: number): Promise<ArticleData> {
    await this.findOwned(payload, id);
    const row = await prisma.article.delete({ where: { id } });
    return toArticleData(row);
  }
}

export default ArticleService;
