import { arrayMove } from "@dnd-kit/sortable";
import { childrenOf } from "@/app/lib/memoTree";
import type { Article } from "@/app/types/Article";
import type { Section } from "@/app/types/Section";

/**
 * サイドバーのドラッグのための、木の扱い
 * サイドバー全体（セクションの見出しと、見えているメモの行）を上から順の 1 列にして、1 つのドラッグの範囲で扱う。
 * 上下に動かした位置で前後の行が決まり、左右にずらした量で深さ（どのメモの中に入れるか）が決まる
 * （dnd-kit の木の並べ替えの例と同じ考え方）。こうすると、階層やセクションをまたいで動かせる
 */

// 1 列にした行。見出しの id は文字列（メモの id は数値なので、ぶつからない）
export type SectionRow = { kind: "section"; id: string; sectionId: number | null; name: string };
export type MemoRow = {
	kind: "memo";
	id: number;
	memo: Article;
	// 深さ（一番上の階層が 0）
	depth: number;
	// どのセクションの中か（中のメモも、一番上の祖先のセクション）
	sectionId: number | null;
	hasChildren: boolean;
};
export type SidebarRow = SectionRow | MemoRow;

// 見出しの行の id（「メモ」は決まった置き場所なので section-memo）
export const sectionRowId = (sectionId: number | null) => `section-${sectionId ?? "memo"}`;

/**
 * サイドバーを、上から見える順の 1 列にする（見出し → そのセクションのメモ → 次の見出し…）
 * 閉じているメモの中と、hiddenUnder のメモの中（ドラッグしているメモの中。中のメモごと動くので、動かす間は隠す）は入れない
 * hiddenSection のセクションのメモも入れない（セクションの見出しをドラッグしている間は、見出しだけを並べ替えやすくする）
 */
export const flattenSidebar = (
	memos: Article[],
	sections: Section[],
	expanded: Set<number>,
	hidden: { under?: number; section?: number } = {},
): SidebarRow[] => {
	const rows: SidebarRow[] = [];
	const visit = (parentId: number | null, sectionId: number | null, depth: number) => {
		for (const memo of childrenOf(memos, parentId, parentId === null ? sectionId : null)) {
			const hasChildren = memos.some((item) => item.parentId === memo.id);
			rows.push({ kind: "memo", id: memo.id, memo, depth, sectionId, hasChildren });
			if (hasChildren && expanded.has(memo.id) && memo.id !== hidden.under) visit(memo.id, sectionId, depth + 1);
		}
	};
	for (const place of [{ id: null, name: "メモ" }, ...sections]) {
		rows.push({ kind: "section", id: sectionRowId(place.id), sectionId: place.id, name: place.name });
		if (place.id === null || place.id !== hidden.section) visit(null, place.id, 0);
	}
	return rows;
};

// メモを落とす先（API の PUT /articles/:id/move に渡すもの）と、そのときの深さ
export type MemoDrop = { parentId: number | null; sectionId: number | null; index: number; depth: number };

/**
 * メモの行を、over の行の位置へ動かし、左右に offsetX（px）ずらしたときに、どこへ入るかを決める
 * - 深さは「元の深さ ＋ ずらした段数」を、入れられる範囲に収める
 *   - 一番深くて、上の行の 1 段下（上の行の中の一番下）。上が見出しなら 0（そのセクションの一番上の階層）
 *   - 一番浅くて、下の行の深さ（下の行より浅くすると、下の行の親が変わってしまう）
 * - 親は、上へさかのぼって最初に見つかる「1 段浅い」メモ。深さが 0 なら親はなく、上の一番近い見出しのセクション
 * - 位置（index）は、新しい親の中で、自分より上にある兄弟の数
 * 一番上の「メモ」の見出しより上には置けない（undefined を返す）
 */
export const projectMemoDrop = (
	rows: SidebarRow[],
	activeId: number,
	overId: string | number,
	offsetX: number,
	indentWidth: number,
): MemoDrop | undefined => {
	const activeIndex = rows.findIndex((row) => row.id === activeId);
	const overIndex = rows.findIndex((row) => row.id === overId);
	const active = rows[activeIndex];
	if (activeIndex === -1 || overIndex === -1 || active.kind !== "memo") return undefined;

	// 一番上の行は「メモ」の見出しで、動かない。それより上に重ねたときは、見出しのすぐ下（一番上）に置く
	const targetIndex = Math.max(overIndex, 1);
	const moved = arrayMove(rows, activeIndex, targetIndex);
	const above = moved[targetIndex - 1];
	const below = moved[targetIndex + 1];
	if (!above) return undefined;

	const maxDepth = above.kind === "section" ? 0 : above.depth + 1;
	const minDepth = below?.kind === "memo" ? below.depth : 0;
	const wanted = active.depth + Math.round(offsetX / indentWidth);
	const depth = Math.min(Math.max(wanted, minDepth), maxDepth);

	// 親（深さ 0 なら、上の一番近い見出し）を探す。そこから下へ、自分の手前までにある兄弟を数える
	let parentId: number | null = null;
	let sectionId: number | null = null;
	let start = 0;
	for (let i = targetIndex - 1; i >= 0; i--) {
		const row = moved[i];
		if (depth === 0 && row.kind === "section") {
			sectionId = row.sectionId;
			start = i + 1;
			break;
		}
		if (depth > 0 && row.kind === "memo" && row.depth === depth - 1) {
			parentId = row.id;
			start = i + 1;
			break;
		}
	}
	const index = moved
		.slice(start, targetIndex)
		.filter((row) => row.kind === "memo" && row.depth === depth && row.id !== activeId).length;
	return { parentId, sectionId: parentId === null ? sectionId : null, index, depth };
};

// セクションの見出しを、over の行の位置へ動かしたときの、セクションの新しい並び（ID を上から順に）
export const projectSectionOrder = (rows: SidebarRow[], activeId: string, overId: string | number) => {
	const activeIndex = rows.findIndex((row) => row.id === activeId);
	const overIndex = rows.findIndex((row) => row.id === overId);
	if (activeIndex === -1 || overIndex === -1) return undefined;
	return arrayMove(rows, activeIndex, overIndex).flatMap((row) =>
		row.kind === "section" && row.sectionId !== null ? [row.sectionId] : [],
	);
};
