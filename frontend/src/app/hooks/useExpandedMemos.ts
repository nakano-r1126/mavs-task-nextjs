import { useCallback, useEffect, useState } from "react";

// ブラウザに覚えさせるときの名前
const storageKey = "memos.expanded";

// 覚えていた値を読む。壊れていたら（手で書き換えられたなど）何も開いていない状態にする
const load = (): Set<number> => {
	try {
		const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
		return new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === "number") : []);
	} catch {
		return new Set();
	}
};

/**
 * サイドバーで、中のメモを開いているメモの ID
 * 再読み込みしても開いたままになるよう、ブラウザ（localStorage）に覚えさせる
 * （開閉は見た目だけの状態で、PC ごとに違ってよいので、DB には保存しない）
 */
export const useExpandedMemos = () => {
	const [expanded, setExpanded] = useState<Set<number>>(() => new Set());

	// localStorage はブラウザにしかないので、画面を出したあとに読む（サーバーで作る HTML と食い違わないように）
	useEffect(() => {
		setExpanded(load());
	}, []);

	const update = useCallback((change: (current: Set<number>) => Set<number>) => {
		setExpanded((current) => {
			const next = change(current);
			localStorage.setItem(storageKey, JSON.stringify([...next]));
			return next;
		});
	}, []);

	// 開いていれば閉じ、閉じていれば開く
	const toggle = useCallback(
		(id: number) =>
			update((current) => {
				const next = new Set(current);
				if (next.has(id)) next.delete(id);
				else next.add(id);
				return next;
			}),
		[update],
	);

	// まとめて開く（開いたメモの親を開く・中にメモを作ったときなど）。すでに開いていれば何もしない
	const expand = useCallback(
		(ids: number[]) =>
			update((current) => (ids.every((id) => current.has(id)) ? current : new Set([...current, ...ids]))),
		[update],
	);

	// 閉じる
	const collapse = useCallback(
		(id: number) =>
			update((current) => {
				if (!current.has(id)) return current;
				const next = new Set(current);
				next.delete(id);
				return next;
			}),
		[update],
	);

	return { expanded, toggle, expand, collapse };
};
