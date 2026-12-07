import prisma from '../../db/prisma.js';
import type { Prisma, Section } from '../../generated/prisma/client.js';
import type { ReorderSectionsInput, SectionData, SectionInput } from '../../schemas/section.schema.js';
import { ConflictException, NotFoundException, UnauthorizedException } from '../../error.exceptions.js';
import type { TokenPayload } from '../auth/AuthService.js';

// DB の行を API の形に変える（authorId と並び順は返さない。並び順は、一覧の順番で分かる）
const toSectionData = (row: Section): SectionData => ({
  id: row.id,
  name: row.name,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

// サイドバーの並び順：並び順の小さい順。同じなら作った順
const listOrder = [
  { position: 'asc' },
  { createdAt: 'asc' },
  { id: 'asc' },
] satisfies Prisma.SectionOrderByWithRelationInput[];

/**
 * セクションのサービス。どのメソッドも、ログイン中のユーザー（トークンのユーザー ID）のセクションだけを扱う
 */
class SectionService {
  private userIdOf(payload: TokenPayload | undefined): number {
    if (!payload) throw new UnauthorizedException();
    return payload.userId;
  }

  /**
   * 自分のセクションを 1 件探す。ないとき・他人のセクションのときは 404（メモと同じく、他人のものがあることを教えない）
   */
  private async findOwned(payload: TokenPayload | undefined, id: number): Promise<Section> {
    const row = await prisma.section.findFirst({ where: { id, authorId: this.userIdOf(payload) } });
    if (!row) throw new NotFoundException('セクションが見つかりません');
    return row;
  }

  /**
   * 一覧（サイドバーの並び順）
   */
  async list(payload: TokenPayload | undefined): Promise<SectionData[]> {
    const rows = await prisma.section.findMany({ where: { authorId: this.userIdOf(payload) }, orderBy: listOrder });
    return rows.map(toSectionData);
  }

  /**
   * 作成。一番下（並び順の一番大きい値より 1 大きい）に置く（上に足すと、今あるセクションの位置がずれて見失いやすいため）
   */
  async create(payload: TokenPayload | undefined, input: SectionInput): Promise<SectionData> {
    const authorId = this.userIdOf(payload);
    const { _max } = await prisma.section.aggregate({ where: { authorId }, _max: { position: true } });
    const position = _max.position === null ? 0 : _max.position + 1;
    const row = await prisma.section.create({ data: { name: input.name, position, authorId } });
    return toSectionData(row);
  }

  /**
   * 名前の変更
   */
  async update(payload: TokenPayload | undefined, id: number, input: SectionInput): Promise<SectionData> {
    await this.findOwned(payload, id);
    const row = await prisma.section.update({ where: { id }, data: { name: input.name } });
    return toSectionData(row);
  }

  /**
   * 並べ替え。自分のセクションの ID を上から順にすべて受け取り、並び順を 0, 1, 2… と振り直して、新しい一覧を返す
   * 送られた ID が自分のセクションとぴったり一致しなければ 409 で、何も変えない（メモの並べ替えと同じ）
   * 並べ替えは中身の変更ではないので、更新日時は元の値のままにする
   */
  async reorder(payload: TokenPayload | undefined, input: ReorderSectionsInput): Promise<SectionData[]> {
    const rows = await prisma.section.findMany({
      where: { authorId: this.userIdOf(payload) },
      select: { id: true, position: true, updatedAt: true },
    });
    const owned = new Map(rows.map((row) => [row.id, row]));
    if (input.ids.length !== owned.size || input.ids.some((id) => !owned.has(id))) {
      throw new ConflictException('セクションの一覧が最新ではありません。画面を再読み込みしてください');
    }
    const changes = input.ids.flatMap((id, position) => {
      const row = owned.get(id);
      if (!row || row.position === position) return [];
      return [prisma.section.update({ where: { id }, data: { position, updatedAt: row.updatedAt } })];
    });
    await prisma.$transaction(changes);
    return this.list(payload);
  }

  /**
   * 削除。自分のセクションであることを確かめてから消し、消したセクションを返す
   * 中のメモ（子・孫も）も一緒に消える（DB の ON DELETE CASCADE）
   */
  async delete(payload: TokenPayload | undefined, id: number): Promise<SectionData> {
    await this.findOwned(payload, id);
    const row = await prisma.section.delete({ where: { id } });
    return toSectionData(row);
  }
}

export default SectionService;
