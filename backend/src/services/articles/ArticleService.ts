import prisma from '../../db/prisma.js';
import type { Article, Prisma } from '../../generated/prisma/client.js';
import {
  ArticleContent,
  type ArticleContentInput,
  type ArticleData,
  type ArticleInput,
  type MoveInput,
  type ReorderInput,
} from '../../schemas/article.schema.js';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '../../error.exceptions.js';
import type { TokenPayload } from '../auth/AuthService.js';

/**
 * 入力の値を、Prisma の JSON の列に入れられる型にする
 * 本文のブロックは zod で「type を持つオブジェクト」までしか確かめていない（ほかの項目は unknown）ので、中をたどって JSON の値だけにする
 * JSON で表せない値（undefined・関数など）は null にする。HTTP の本文は JSON なので、実際には来ない
 */
const toJsonValue = (value: unknown): Prisma.InputJsonValue | null => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (Array.isArray(value)) return value.map(toJsonValue);
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toJsonValue(item)]));
  }
  return null;
};

// 本文（ブロックの配列か、前の形のマークダウンの文字列）を、DB の JSONB の列に入れる値にする
const toContentJson = (content: ArticleContentInput['content']): Prisma.InputJsonValue =>
  typeof content === 'string' ? content : content.map(toJsonValue);

/**
 * DB の本文を、API の本文の形にする
 * DB では JSON の値（型の上では何でもありうる）なので、API のスキーマで確かめる
 * ブロックの配列でも文字列でもない（形が崩れた）ときは、エラーにせず JSON の文字列にして返す
 * （一覧は全メモを 1 回で返すので、1 件の崩れた本文でサイドバー全体が出なくならないように。画面は文字列を普通の文章として表示する）
 */
const toContentData = (content: Prisma.JsonValue): ArticleData['content'] => {
  const parsed = ArticleContent.safeParse(content);
  return parsed.success ? parsed.data : JSON.stringify(content);
};

// DB の行を API の形に変える（authorId は返さない。日時は ISO 形式の文字列にする）
const toArticleData = (row: Article): ArticleData => ({
  id: row.id,
  title: row.title,
  content: toContentData(row.content),
  parentId: row.parentId,
  sectionId: row.sectionId,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

// サイドバーの並び順：並び順（同じ親の中の順番）の小さい順。同じなら（並べ替える前からあるメモ）作成日時の新しい順
// 更新日時の順にしないのは、自動保存のたびに一覧の並びが動いてしまうため
const listOrder = [
  { position: 'asc' },
  { createdAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.ArticleOrderByWithRelationInput[];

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
  private async findOwned(
    payload: TokenPayload | undefined,
    id: number,
    message = 'メモが見つかりません'
  ): Promise<Article> {
    const row = await prisma.article.findFirst({ where: { id, ...this.ownedBy(payload) } });
    if (!row) throw new NotFoundException(message);
    return row;
  }

  /**
   * 自分のセクションであることを確かめる（null は「メモ」なので確かめない）。他人のセクション・ないセクションは 404
   */
  private async checkSection(payload: TokenPayload | undefined, sectionId: number | null, message: string) {
    if (sectionId === null) return;
    const section = await prisma.section.findFirst({ where: { id: sectionId, authorId: this.userIdOf(payload) } });
    if (!section) throw new NotFoundException(message);
  }

  /**
   * 一覧。階層に関係なく自分のメモをすべて、サイドバーの並び順で返す（木の形には画面で組み立てる。親の ID で、同じ親の子を集めればよい）
   */
  async list(payload: TokenPayload | undefined): Promise<ArticleData[]> {
    const rows = await prisma.article.findMany({
      where: this.ownedBy(payload),
      orderBy: listOrder,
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
   * 親のメモを渡したら、その中に作る。親は自分のメモでなければならない（他人のメモ・ないメモは 404）
   * 一番上の階層に作るときは、渡されたセクションに入れる（自分のセクションでなければ 404）。中のメモは親についていくので、セクションは持たない
   */
  async create(payload: TokenPayload | undefined, input: ArticleInput): Promise<ArticleData> {
    const authorId = this.userIdOf(payload);
    const { parentId } = input;
    const sectionId = parentId === null ? input.sectionId : null;
    if (parentId !== null) await this.findOwned(payload, parentId, '親のメモが見つかりません');
    await this.checkSection(payload, sectionId, 'セクションが見つかりません');
    // 同じ親（一番上の階層なら同じセクション）の中の一番上に置く：並び順の一番小さい値より 1 小さくする（ほかになければ 0）
    const { _min } = await prisma.article.aggregate({
      where: { authorId, parentId, sectionId },
      _min: { position: true },
    });
    const position = _min.position === null ? 0 : _min.position - 1;
    const row = await prisma.article.create({
      data: { title: input.title, content: toContentJson(input.content), position, parentId, sectionId, authorId },
    });
    return toArticleData(row);
  }

  /**
   * 更新。自分のメモであることを確かめてから、タイトルと本文を置き換える
   */
  async update(payload: TokenPayload | undefined, id: number, input: ArticleContentInput): Promise<ArticleData> {
    await this.findOwned(payload, id);
    const row = await prisma.article.update({
      where: { id },
      data: { title: input.title, content: toContentJson(input.content) },
    });
    return toArticleData(row);
  }

  /**
   * 並べ替え（同じ親の中で）。その親の中の自分のメモの ID を上から順にすべて受け取り、並び順を 0, 1, 2… と振り直して、新しい一覧を返す
   * 送られた ID がその親の中の自分のメモとぴったり一致しないとき（一部だけ・他人のメモ・別の親のメモ・別のタブで追加や削除をして一覧が古い）は
   * 409 にして、何も変えない（他人のメモが混ざっていても、存在しないメモと同じ答えにする）
   */
  async reorder(payload: TokenPayload | undefined, input: ReorderInput): Promise<ArticleData[]> {
    // 一番上の階層ならセクションごと。中のメモはセクションを持たない（null）
    const sectionId = input.parentId === null ? input.sectionId : null;
    const rows = await prisma.article.findMany({
      where: { ...this.ownedBy(payload), parentId: input.parentId, sectionId },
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
   * 移動。メモを、別の親の下（parentId が null なら、sectionId のセクションの一番上の階層）の、指定した位置へ動かして、新しい一覧を返す
   * 動かした先の兄弟の並び順は 0, 1, 2… と振り直す（変わるものだけを書き換える）。並べ替えと同じく、更新日時は変えない
   * - 動かすメモ・動かした先の親・セクションが、自分のものでなければ 404
   * - 中のメモへ動かすと、セクションは持たなくなる（親についていく）
   * - 自分自身や、自分の中のメモ（子・孫…）の下へは動かせない（親子が輪になって、どこからもたどれなくなるため）。400
   */
  async move(payload: TokenPayload | undefined, id: number, input: MoveInput): Promise<ArticleData[]> {
    // 自分のメモを全部読む（親をたどるのと、動かした先の兄弟を並べるのに使う）
    const rows = await prisma.article.findMany({
      where: this.ownedBy(payload),
      select: { id: true, parentId: true, sectionId: true, position: true, updatedAt: true },
      orderBy: listOrder,
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const target = byId.get(id);
    if (!target) throw new NotFoundException('メモが見つかりません');

    const { parentId } = input;
    const sectionId = parentId === null ? input.sectionId : null;
    await this.checkSection(payload, sectionId, '移動先のセクションが見つかりません');
    if (parentId !== null) {
      if (!byId.has(parentId)) throw new NotFoundException('移動先のメモが見つかりません');
      // 動かした先の親から上へたどり、動かすメモに行き当たったら、自分の中へ動かそうとしている
      for (
        let current = byId.get(parentId);
        current;
        current = current.parentId === null ? undefined : byId.get(current.parentId)
      ) {
        if (current.id === id) {
          throw new BadRequestException('メモを、そのメモ自身やその中のメモの下には移動できません');
        }
      }
    }

    // 動かした先の兄弟（同じ親・同じセクションの、動かすメモを除くメモ）の、指定した位置に差し込む
    const siblings = rows.filter((row) => row.parentId === parentId && row.sectionId === sectionId && row.id !== id);
    siblings.splice(Math.min(input.index, siblings.length), 0, target);

    // 並び順か、親・セクションが変わるメモだけを、まとめて（トランザクションで）書き換える
    const changes = siblings.flatMap((row, position) => {
      const moved = row.id === id;
      const placeChanged = row.parentId !== parentId || row.sectionId !== sectionId;
      if (row.position === position && (!moved || !placeChanged)) return [];
      return [
        prisma.article.update({
          where: { id: row.id },
          data: { position, ...(moved && { parentId, sectionId }), updatedAt: row.updatedAt },
        }),
      ];
    });
    await prisma.$transaction(changes);
    return this.list(payload);
  }

  /**
   * 削除。自分のメモであることを確かめてから消し、消したメモを返す（画面で「〇〇を削除しました」と出せるように）
   * 中のメモ（子・孫…）も一緒に消える（DB の ON DELETE CASCADE）
   */
  async delete(payload: TokenPayload | undefined, id: number): Promise<ArticleData> {
    await this.findOwned(payload, id);
    const row = await prisma.article.delete({ where: { id } });
    return toArticleData(row);
  }
}

export default ArticleService;
