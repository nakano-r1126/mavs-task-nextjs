"use client";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { useApi } from "@/app/hooks/useApi";
import { descendantIdsOf, moveInList } from "@/app/lib/memoTree";
import type { Article, ListArticlesResponse } from "@/app/types/Article";

export const errorMessage = "エラーが発生しました。時間をおいてもう一度お試しください";

/**
 * メモの一覧を、サイドバーとエディターで共有する
 * 一覧は画面を開いたときに 1 回だけ取得し、そのあとの追加・編集・削除は、取り直さずにここを書き換える
 */
type MemosContextValue = {
	// undefined は読み込み中
	memos: Article[] | undefined;
	// 一覧が取得できなかったときのメッセージ
	loadError: string;
	// メモを作り、一覧に足す（親を渡すと、そのメモの中の一番上。渡さなければ一番上の階層の一番上）。作れなかったら undefined
	createMemo: (parentId?: number | null) => Promise<Article | undefined>;
	// エディターで書き換えたタイトル・本文・更新日時を、一覧にも反映する（サイドバーのタイトルがすぐ変わるように）
	updateMemo: (memo: Article) => void;
	// 一覧から消す（中のメモ（子・孫…）も消す。API の削除も中のメモを一緒に消すため）
	removeMemo: (id: number) => void;
	// ある親の中で、ドラッグしたあとの並び順（メモの ID を上から順に）にして、保存する
	reorderMemos: (parentId: number | null, ids: number[]) => void;
	// メモを、別の親の中（null なら一番上の階層）の index 番目へ動かして、保存する。動かせたら true
	moveMemo: (id: number, parentId: number | null, index: number) => Promise<boolean>;
};

const MemosContext = createContext<MemosContextValue | undefined>(undefined);

export const MemosProvider = ({ children }: { children: ReactNode }) => {
	const api = useApi();
	const [memos, setMemos] = useState<Article[] | undefined>(undefined);
	const [loadError, setLoadError] = useState("");

	// 一覧を取得する（API がサイドバーの並び順で返す。本文も入っているので、開くときに取り直さない）
	const loadMemos = useCallback(
		() =>
			api("/articles")
				.then(async (response) => {
					if (response.status === 401) return; // サインイン画面への移動は useApi に任せる
					if (!response.ok) throw new Error();
					const data: ListArticlesResponse = await response.json();
					setMemos(data.items);
				})
				.catch(() => setLoadError(errorMessage)),
		[api],
	);

	useEffect(() => {
		loadMemos();
	}, [loadMemos]);

	const createMemo = useCallback(async (parentId: number | null = null) => {
		// タイトルは空で作る（押した瞬間に書き始められるように。画面では「無題」と表示する）
		const response = await api("/articles", {
			method: "POST",
			body: JSON.stringify({ title: "", content: "", parentId }),
		});
		if (!response.ok) return undefined;
		const memo: Article = await response.json();
		setMemos((current) => [memo, ...(current ?? [])]);
		return memo;
	}, [api]);

	// 親や並び順は、エディターが開いている間にサイドバーで変わることがあるので、エディターの持っている古い値で上書きしない
	const updateMemo = useCallback((memo: Article) => {
		setMemos((current) =>
			current?.map((item) =>
				item.id === memo.id
					? { ...item, title: memo.title, content: memo.content, updatedAt: memo.updatedAt }
					: item,
			),
		);
	}, []);

	const removeMemo = useCallback((id: number) => {
		setMemos((current) => {
			if (!current) return current;
			const removed = descendantIdsOf(current, id).add(id);
			return current.filter((item) => !removed.has(item.id));
		});
	}, []);

	// 並べ替え・移動で、保存がうまくいかなかったときの共通の扱い
	// 409・404・400：別のタブで変わったなどで、この画面の一覧が古い・動かせない。理由を出して、一覧を取り直す
	const recover = useCallback(
		async (response: Response, previous: Article[] | undefined, conflictMessage: string) => {
			if (response.status === 409 || response.status === 404 || response.status === 400) {
				const body: { message?: string } = await response.json().catch(() => ({}));
				toast.error(response.status === 409 ? conflictMessage : (body.message ?? errorMessage));
				await loadMemos();
				return;
			}
			setMemos(previous);
			toast.error(errorMessage);
		},
		[loadMemos],
	);

	const reorderMemos = useCallback(
		async (parentId: number | null, ids: number[]) => {
			if (!memos) return;
			// 先に画面の並びを変えてから保存する（API の返事を待たずに、落とした場所にすぐ並ぶように）
			// その親の子を、新しい順番で先頭に集める（兄弟の中での順番だけが意味を持つので、ほかのメモの位置は変わらない）
			const previous = memos;
			const byId = new Map(memos.map((memo) => [memo.id, memo]));
			setMemos([...ids.flatMap((id) => byId.get(id) ?? []), ...memos.filter((memo) => memo.parentId !== parentId)]);
			try {
				const response = await api("/articles/order", {
					method: "PUT",
					body: JSON.stringify({ parentId, ids }),
				});
				if (response.status === 401) return; // サインイン画面への移動は useApi に任せる
				if (!response.ok) {
					await recover(response, previous, "メモの一覧が変わっていたので、読み込み直しました。もう一度並べ替えてください");
					return;
				}
				// 返ってきた一覧では置き換えない（まだ保存していないタイトルの入力が、古いタイトルに戻ってしまうため）
			} catch {
				// 通信できなかったら、元の並びに戻す
				setMemos(previous);
				toast.error(errorMessage);
			}
		},
		[api, memos, recover],
	);

	const moveMemo = useCallback(
		async (id: number, parentId: number | null, index: number) => {
			if (!memos) return false;
			// 並べ替えと同じく、先に画面を変えてから保存する
			const previous = memos;
			setMemos(moveInList(memos, id, parentId, index));
			try {
				const response = await api(`/articles/${id}/move`, {
					method: "PUT",
					body: JSON.stringify({ parentId, index }),
				});
				if (response.status === 401) return false;
				if (!response.ok) {
					await recover(response, previous, errorMessage);
					return false;
				}
				return true;
			} catch {
				setMemos(previous);
				toast.error(errorMessage);
				return false;
			}
		},
		[api, memos, recover],
	);

	return (
		<MemosContext.Provider value={{ memos, loadError, createMemo, updateMemo, removeMemo, reorderMemos, moveMemo }}>
			{children}
		</MemosContext.Provider>
	);
};

export const useMemos = () => {
	const value = useContext(MemosContext);
	if (!value) throw new Error("useMemos は MemosProvider の中で使う");
	return value;
};
