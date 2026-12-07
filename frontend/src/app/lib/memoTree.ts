import type { Article } from "@/app/types/Article";

/**
 * メモの木（メモの中のメモ）を扱う関数
 * API は階層に関係なく、すべてのメモを並び順で返す。同じ親の子を、その順のまま集めれば、兄弟の並びになる
 */

// ある親の子（parentId が null なら一番上の階層）を、並び順のまま返す
export const childrenOf = (memos: Article[], parentId: number | null) =>
	memos.filter((memo) => memo.parentId === parentId);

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

// 木を、サイドバーと同じ順（親のすぐ下にその子）に、1 列に並べて返す（移動先の候補を、サイドバーと同じ順で出すのに使う）
export const flattenTree = (memos: Article[]) => {
	const result: Article[] = [];
	const visit = (parentId: number | null) => {
		for (const memo of childrenOf(memos, parentId)) {
			result.push(memo);
			visit(memo.id);
		}
	};
	visit(null);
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
// 動かした先の兄弟の index 番目に差し込む（兄弟の数より大きければ一番下）
export const moveInList = (memos: Article[], id: number, parentId: number | null, index: number) => {
	const target = memos.find((memo) => memo.id === id);
	if (!target) return memos;
	const rest = memos.filter((memo) => memo.id !== id);
	const moved = { ...target, parentId };
	// 差し込む位置の兄弟の前に入れる。いなければ最後に入れる（兄弟の中での順番だけが意味を持つので、それでよい）
	const anchor = childrenOf(rest, parentId)[index];
	if (!anchor) return [...rest, moved];
	const at = rest.indexOf(anchor);
	return [...rest.slice(0, at), moved, ...rest.slice(at)];
};
