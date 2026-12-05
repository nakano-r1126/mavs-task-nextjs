"use client";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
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
};

const MemosContext = createContext<MemosContextValue | undefined>(undefined);

export const MemosProvider = ({ children }: { children: ReactNode }) => {
	const api = useApi();
	const [memos, setMemos] = useState<Article[] | undefined>(undefined);
	const [loadError, setLoadError] = useState("");

	// 一覧を取得する（API が作成日時の新しい順に並べて返す。本文も入っているので、開くときに取り直さない）
	useEffect(() => {
		api("/articles")
			.then(async (response) => {
				if (response.status === 401) return; // サインイン画面への移動は useApi に任せる
				if (!response.ok) throw new Error();
				const data: ListArticlesResponse = await response.json();
				setMemos(data.items);
			})
			.catch(() => setLoadError(errorMessage));
	}, [api]);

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

	return (
		<MemosContext.Provider value={{ memos, loadError, createMemo, updateMemo, removeMemo }}>
			{children}
		</MemosContext.Provider>
	);
};

export const useMemos = () => {
	const value = useContext(MemosContext);
	if (!value) throw new Error("useMemos は MemosProvider の中で使う");
	return value;
};
