import { z } from '../openapi/zod.js';
import { SectionId } from './section.schema.js';

// メモの ID（URL 以外で受け取るとき）
const ArticleId = z
  .number('メモの ID は数値で指定してください')
  .int('メモの ID は整数で指定してください')
  .positive('メモの ID は 1 以上で指定してください');

// 親のメモの ID。null なら一番上の階層
const ParentId = ArticleId.nullable().openapi({
  description: '親のメモの ID（メモの中のメモにするとき）。null なら一番上の階層',
  example: null,
});

// 本文のブロック（BlockNote のブロック）。種類（type）だけを確かめ、ほかの項目（props・content・children など）はそのまま通す
// ブロックの細かい形を決めるのは画面のエディターなので、API は形を決めすぎない。looseObject にするのは、出力の parse で、知らない項目を落とさないため
const ContentBlock = z
  .looseObject({ type: z.string('ブロックの種類（type）は文字列で指定してください') })
  .openapi('ContentBlock', {
    description: '本文のブロック（BlockNote のブロック）。type のほかに props・content・children などを持つ',
    example: { type: 'paragraph', content: [{ type: 'text', text: '牛乳を買う', styles: {} }] },
  });

// 本文：ブロックの配列。前にマークダウンで保存したメモだけは、マークダウンの文字列のまま返す（画面はマークダウンとして読む）
export const ArticleContent = z
  .union([z.array(ContentBlock), z.string()], '本文はブロックの配列で指定してください')
  .openapi('ArticleContent', {
    description:
      '本文。画面のブロックのエディター（BlockNote）のブロックの配列。空のメモは []。' +
      '前にマークダウンで保存したメモは、マークダウンの文字列（画面はマークダウンとして読む。API から文字列で書くこともできる）',
    example: [
      { type: 'heading', props: { level: 3 }, content: [{ type: 'text', text: '買い物', styles: {} }] },
      { type: 'checkListItem', props: { checked: false }, content: [{ type: 'text', text: '牛乳', styles: {} }] },
    ],
  });

// メモの基準のスキーマ。入力と出力は、ここから派生させる
export const Article = z
  .object({
    id: z.number().int().openapi({ example: 1 }),
    // DB の列が VARCHAR(255) なので、255 文字まで
    // 空でもよい（「新しいメモ」を押した瞬間に、タイトルなしでメモを作るため。画面では「無題」と表示する）
    title: z
      .string('タイトルは文字列で入力してください')
      .trim()
      .max(255, 'タイトルは 255 文字以内で入力してください')
      .openapi({ example: '買い物リスト' }),
    // 本文は空（[]）でもよい。ブロックの配列か、前の形のマークダウンの文字列
    content: ArticleContent,
    parentId: ParentId,
    sectionId: SectionId,
    createdAt: z.iso.datetime().openapi({ example: '2026-12-04T10:00:00.000Z' }),
    updatedAt: z.iso.datetime().openapi({ example: '2026-12-04T10:00:00.000Z' }),
  })
  .openapi('Article');

// URL の /:id。文字列で届くので数値にする
export const ArticleParams = z
  .object({
    id: z.coerce
      .number('メモの ID は数値で指定してください')
      .int('メモの ID は整数で指定してください')
      .positive('メモの ID は 1 以上で指定してください')
      .openapi({ example: 1 }),
  })
  .openapi('ArticleParams');

// POST /articles の入力。id や作成日時はクライアントに決めさせない
// 親のメモを渡すと、その中に作る（渡さなければ一番上の階層）。一番上の階層に作るときは、セクションも選べる（渡さなければ「メモ」）
export const CreateArticleBody = Article.pick({ title: true, content: true })
  .extend({ parentId: ParentId.default(null), sectionId: SectionId.default(null) })
  .openapi('CreateArticleBody');

// PUT /articles/:id の入力（タイトルと本文をまるごと置き換える）
export const UpdateArticleBody = Article.pick({ title: true, content: true }).openapi('UpdateArticleBody');

// PUT /articles/order の入力（サイドバーでドラッグしたあとの並び順）
// ある親の中のメモ（一番上の階層なら parentId は null で、sectionId でセクションを選ぶ）の ID を、上から順にすべて送る。一部だけ・他人のメモ・古い一覧のときは 409（サービスで確かめる）
export const ReorderArticlesBody = z
  .object({
    parentId: ParentId.default(null),
    sectionId: SectionId.default(null),
    ids: z
      .array(ArticleId, '並び順はメモの ID の配列で指定してください')
      .max(1000, 'メモは 1000 件までしか並べ替えられません')
      .refine((ids) => new Set(ids).size === ids.length, '同じメモの ID が 2 回以上入っています')
      .openapi({ description: 'その親の中の、自分のメモの ID を、上から順にすべて並べたもの', example: [3, 1, 2] }),
  })
  .openapi('ReorderArticlesBody');

// PUT /articles/:id/move の入力（別の親の下・別のセクションへ動かす。「移動」のメニューや、別の階層へのドラッグで使う）
// 一番上の階層へ動かすとき（parentId が null）は、sectionId でセクションを選ぶ（渡さなければ「メモ」）
export const MoveArticleBody = z
  .object({
    parentId: ParentId,
    sectionId: SectionId.default(null),
    index: z
      .number('位置は数値で指定してください')
      .int('位置は整数で指定してください')
      .min(0, '位置は 0 以上で指定してください')
      .default(0)
      .openapi({ description: '動かした先の親の中での位置（0 が一番上）。子の数より大きければ一番下', example: 0 }),
  })
  .openapi('MoveArticleBody');

// メモ 1 件の出力
export const ArticleResponse = Article.openapi('ArticleResponse');

// GET /articles・PUT /articles/order の出力（サイドバーの並び順。並べ替える前からあるメモは作成日時の新しい順）
// 一覧は配列をオブジェクトで包んで返す（あとで件数やページ分けの情報を足しても、items を読む側が壊れないように）
export const ListArticlesResponse = z
  .object({
    items: z.array(ArticleResponse),
  })
  .openapi('ListArticlesResponse');

// サービスで使う型（スキーマから作る。手で書かない）
export type ArticleInput = z.output<typeof CreateArticleBody>;
export type ArticleContentInput = z.output<typeof UpdateArticleBody>;
export type ReorderInput = z.output<typeof ReorderArticlesBody>;
export type MoveInput = z.output<typeof MoveArticleBody>;
export type ArticleData = z.input<typeof ArticleResponse>;
