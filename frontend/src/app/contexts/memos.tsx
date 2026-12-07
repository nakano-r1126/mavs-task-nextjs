"use client";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { useApi } from "@/app/hooks/useApi";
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
	// メモを作り、一覧の一番上に足す。作れなかったら undefined
	createMemo: () => Promise<Article | undefined>;
	// エディターで書き換えた内容を、一覧にも反映する（サイドバーのタイトルがすぐ変わるように）
	updateMemo: (memo: Article) => void;
	// 一覧から消す
	removeMemo: (id: number) => void;
	// サイドバーでドラッグしたあとの並び順（メモの ID を上から順に）にして、保存する
	reorderMemos: (ids: number[]) => void;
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

	const createMemo = useCallback(async () => {
		// タイトルは空で作る（押した瞬間に書き始められるように。画面では「無題」と表示する）
		const response = await api("/articles", {
			method: "POST",
			body: JSON.stringify({ title: "", content: "" }),
		});
		if (!response.ok) return undefined;
		const memo: Article = await response.json();
		setMemos((current) => [memo, ...(current ?? [])]);
		return memo;
	}, [api]);

	const updateMemo = useCallback((memo: Article) => {
		setMemos((current) => current?.map((item) => (item.id === memo.id ? memo : item)));
	}, []);

	const removeMemo = useCallback((id: number) => {
		setMemos((current) => current?.filter((item) => item.id !== id));
	}, []);

	const reorderMemos = useCallback(
		async (ids: number[]) => {
			// 先に画面の並びを変えてから保存する（API の返事を待たずに、落とした場所にすぐ並ぶように）
			const previous = memos;
			const byId = new Map(memos?.map((memo) => [memo.id, memo]));
			setMemos(ids.flatMap((id) => byId.get(id) ?? []));
			try {
				const response = await api("/articles/order", { method: "PUT", body: JSON.stringify({ ids }) });
				if (response.status === 401) return; // サインイン画面への移動は useApi に任せる
				// 409：別のタブでメモを足したり消したりして、この画面の一覧が古い。一覧を取り直す
				if (response.status === 409) {
					toast.error("メモの一覧が変わっていたので、読み込み直しました。もう一度並べ替えてください");
					await loadMemos();
					return;
				}
				if (!response.ok) throw new Error();
				// 返ってきた一覧では置き換えない（まだ保存していないタイトルの入力が、古いタイトルに戻ってしまうため）
			} catch {
				// 保存できなかったら、元の並びに戻す
				setMemos(previous);
				toast.error(errorMessage);
			}
		},
		[api, memos, loadMemos],
	);

	return (
		<MemosContext.Provider value={{ memos, loadError, createMemo, updateMemo, removeMemo, reorderMemos }}>
			{children}
		</MemosContext.Provider>
	);
};

export const useMemos = () => {
	const value = useContext(MemosContext);
	if (!value) throw new Error("useMemos は MemosProvider の中で使う");
	return value;
};
