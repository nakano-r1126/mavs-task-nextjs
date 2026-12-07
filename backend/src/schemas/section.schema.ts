import { z } from '../openapi/zod.js';

// セクションの ID（URL 以外で受け取るとき）
const SectionIdNumber = z
  .number('セクションの ID は数値で指定してください')
  .int('セクションの ID は整数で指定してください')
  .positive('セクションの ID は 1 以上で指定してください');

// メモが入るセクションの ID。null なら一番上の「メモ」（いつもある置き場所）
export const SectionId = SectionIdNumber.nullable().openapi({
  description: 'セクションの ID。null なら一番上の「メモ」。中のメモ（親のあるメモ）はいつも null（親のセクションに入る）',
  example: null,
});

// セクションの基準のスキーマ。入力と出力は、ここから派生させる
export const Section = z
  .object({
    id: z.number().int().openapi({ example: 1 }),
    // DB の列が VARCHAR(255) なので、255 文字まで。空の見出しは見分けられないので、1 文字以上
    name: z
      .string('セクションの名前は文字列で入力してください')
      .trim()
      .min(1, 'セクションの名前を入力してください')
      .max(255, 'セクションの名前は 255 文字以内で入力してください')
      .openapi({ example: '仕事' }),
    createdAt: z.iso.datetime().openapi({ example: '2026-12-07T10:00:00.000Z' }),
    updatedAt: z.iso.datetime().openapi({ example: '2026-12-07T10:00:00.000Z' }),
  })
  .openapi('Section');

// URL の /:id。文字列で届くので数値にする
export const SectionParams = z
  .object({
    id: z.coerce
      .number('セクションの ID は数値で指定してください')
      .int('セクションの ID は整数で指定してください')
      .positive('セクションの ID は 1 以上で指定してください')
      .openapi({ example: 1 }),
  })
  .openapi('SectionParams');

// POST /sections の入力（名前だけ。id・並び順・作成日時はクライアントに決めさせない）
export const CreateSectionBody = Section.pick({ name: true }).openapi('CreateSectionBody');

// PUT /sections/:id の入力（名前を変える）
export const UpdateSectionBody = Section.pick({ name: true }).openapi('UpdateSectionBody');

// PUT /sections/order の入力。自分のセクションの ID を、上から順にすべて送る（一部だけ・他人のもの・古い一覧のときは 409）
export const ReorderSectionsBody = z
  .object({
    ids: z
      .array(SectionIdNumber, '並び順はセクションの ID の配列で指定してください')
      .max(1000, 'セクションは 1000 件までしか並べ替えられません')
      .refine((ids) => new Set(ids).size === ids.length, '同じセクションの ID が 2 回以上入っています')
      .openapi({ description: '自分のセクションの ID を、上から順にすべて並べたもの', example: [2, 1] }),
  })
  .openapi('ReorderSectionsBody');

// セクション 1 件の出力
export const SectionResponse = Section.openapi('SectionResponse');

// GET /sections・PUT /sections/order の出力（サイドバーの並び順）
export const ListSectionsResponse = z
  .object({
    items: z.array(SectionResponse),
  })
  .openapi('ListSectionsResponse');

// サービスで使う型（スキーマから作る。手で書かない）
export type SectionInput = z.output<typeof CreateSectionBody>;
export type ReorderSectionsInput = z.output<typeof ReorderSectionsBody>;
export type SectionData = z.input<typeof SectionResponse>;
