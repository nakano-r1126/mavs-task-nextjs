import type { Article } from "@/app/types/Article";

/**
 * メモの木（メモの中のメモ）を扱う関数
 * API は階層に関係なく、すべてのメモを並び順で返す。同じ親の子を、その順のまま集めれば、兄弟の並びになる
 * 一番上の階層のメモは、セクション（sectionId。null は「メモ」）ごとに分かれる。中のメモの sectionId はいつも null で、親についていく
 */

// ある親の子を、並び順のまま返す。parentId が null なら、そのセクション（null は「メモ」）の一番上の階層
export const childrenOf = (memos: Article[], parentId: number | null, sectionId: number | null = null) =>
	memos.filter((memo) => memo.parentId === parentId && (parentId !== null || memo.sectionId === sectionId));

// 中のメモ（子・孫…）の ID をすべて返す（削除の件数や、移動先から外すメモに使う）
export const descendantIdsOf = (memos: Article[], id: number) => {
	const ids = new Set<number>();
	const visit = (parentId: number) => {
		for (const child of childrenOf(memos, parentId)) {
			ids.add(child.id);
			visit(child.id);
		}
	};
	visit(id);
	return ids;
};

// セクションの中のメモ（一番上の階層と、その中のメモ）の ID をすべて返す（セクションを消すときの件数と、一覧から消すメモに使う）
export const sectionMemoIdsOf = (memos: Article[], sectionId: number) => {
	const ids = new Set<number>();
	for (const memo of childrenOf(memos, null, sectionId)) {
		ids.add(memo.id);
		for (const id of descendantIdsOf(memos, memo.id)) ids.add(id);
	}
	return ids;
};

// 木を、サイドバーと同じ順（セクションの順に、親のすぐ下にその子）に、1 列に並べて返す
// （移動先やリンクの候補を、サイドバーと同じ順で出すのに使う）。sectionIds は「メモ」（null）とセクションの ID を、サイドバーの順に並べたもの
export const flattenTree = (memos: Article[], sectionIds: (number | null)[]) => {
	const result: Article[] = [];
	const visit = (parentId: number | null, sectionId: number | null = null) => {
		for (const memo of childrenOf(memos, parentId, sectionId)) {
			result.push(memo);
			visit(memo.id);
		}
	};
	for (const sectionId of sectionIds) visit(null, sectionId);
	return result;
};

// 親・祖父母…を、一番上の階層から順に返す（パンくずや、開いているメモの親を開くのに使う）
export const ancestorsOf = (memos: Article[], id: number) => {
	const byId = new Map(memos.map((memo) => [memo.id, memo]));
	const ancestors: Article[] = [];
	for (let parentId = byId.get(id)?.parentId; parentId != null; parentId = byId.get(parentId)?.parentId) {
		const parent = byId.get(parentId);
		// 親が一覧にない（消えた直後など）か、念のため輪になっていたら止める
		if (!parent || ancestors.includes(parent)) break;
		ancestors.unshift(parent);
	}
	return ancestors;
};

// 移動を、一覧に反映する（API の PUT /articles/:id/move と同じ動き。画面を先に変えるのに使う）
// 動かした先の兄弟の index 番目に差し込む（兄弟の数より大きければ一番下）。sectionId は、一番上の階層へ動かすときだけ使う
export const moveInList = (
	memos: Article[],
	id: number,
	parentId: number | null,
	sectionId: number | null,
	index: number,
) => {
	const target = memos.find((memo) => memo.id === id);
	if (!target) return memos;
	const rest = memos.filter((memo) => memo.id !== id);
	const moved = { ...target, parentId, sectionId: parentId === null ? sectionId : null };
	// 差し込む位置の兄弟の前に入れる。いなければ最後に入れる（兄弟の中での順番だけが意味を持つので、それでよい）
	const anchor = childrenOf(rest, parentId, moved.sectionId)[index];
	if (!anchor) return [...rest, moved];
	const at = rest.indexOf(anchor);
	return [...rest.slice(0, at), moved, ...rest.slice(at)];
};
