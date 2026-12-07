import prisma from '../../db/prisma.js';
import type { Article, Prisma } from '../../generated/prisma/client.js';
import type { ArticleData, ArticleInput, ReorderInput } from '../../schemas/article.schema.js';
import { ConflictException, NotFoundException, UnauthorizedException } from '../../error.exceptions.js';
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
   * 「ログイン中のユーザーのメモ」という条件を作る（一覧用のインデックス (author_id, position, created_at) がそのまま使える）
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
   * 一覧（サイドバーの並び順。並び順が同じとき（並べ替える前からあるメモ）は作成日時の新しい順）
   * 更新日時の順にしないのは、自動保存のたびに一覧の並びが動いてしまうため
   */
  async list(payload: TokenPayload | undefined): Promise<ArticleData[]> {
    const rows = await prisma.article.findMany({
      where: this.ownedBy(payload),
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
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
    const authorId = this.userIdOf(payload);
    // 一番上に置く：自分のメモの並び順の一番小さい値より 1 小さくする（メモがなければ 0）
    const { _min } = await prisma.article.aggregate({ where: { authorId }, _min: { position: true } });
    const position = _min.position === null ? 0 : _min.position - 1;
    const row = await prisma.article.create({
      data: { title: input.title, content: input.content, position, authorId },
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
   * 並べ替え。自分のメモの ID を上から順にすべて受け取り、並び順を 0, 1, 2… と振り直して、新しい一覧を返す
   * 送られた ID が自分のメモとぴったり一致しないとき（一部だけ・他人のメモ・別のタブで追加や削除をして一覧が古い）は 409 にして、何も変えない
   * （他人のメモが混ざっていても、存在しないメモと同じ答えにする）
   */
  async reorder(payload: TokenPayload | undefined, input: ReorderInput): Promise<ArticleData[]> {
    const rows = await prisma.article.findMany({
      where: this.ownedBy(payload),
      select: { id: true, position: true, updatedAt: true },
    });
    const owned = new Map(rows.map((row) => [row.id, row]));
    if (input.ids.length !== owned.size || input.ids.some((id) => !owned.has(id))) {
      throw new ConflictException('メモの一覧が最新ではありません。画面を再読み込みしてください');
    }

    // 並び順が変わるメモだけを、まとめて（トランザクションで）書き換える。途中で失敗したら、どれも変わらない
    // 並べ替えはメモの中身の変更ではないので、更新日時は元の値のままにする（@updatedAt は、値を渡すとそれを使う）
    const changes = input.ids.flatMap((id, position) => {
      const row = owned.get(id);
      if (!row || row.position === position) return [];
      return [prisma.article.update({ where: { id }, data: { position, updatedAt: row.updatedAt } })];
    });
    await prisma.$transaction(changes);
    return this.list(payload);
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
