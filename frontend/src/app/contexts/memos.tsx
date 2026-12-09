"use client";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { useApi } from "@/app/hooks/useApi";
import { descendantIdsOf, moveInList, sectionMemoIdsOf } from "@/app/lib/memoTree";
import type { Article, ListArticlesResponse } from "@/app/types/Article";
import type { ListSectionsResponse, Section } from "@/app/types/Section";

export const errorMessage = "エラーが発生しました。時間をおいてもう一度お試しください";

/**
 * メモとセクションの一覧を、サイドバーとエディターで共有する
 * 一覧は画面を開いたときに 1 回だけ取得し、そのあとの追加・編集・削除は、取り直さずにここを書き換える
 * セクションもここに置く（セクションを消すと中のメモも消えるので、2 つの一覧を一緒に書き換えるため）
 */
type MemosContextValue = {
	// undefined は読み込み中
	memos: Article[] | undefined;
	// サイドバーのセクション（並び順）。一番上の「メモ」は含まない。undefined は読み込み中
	sections: Section[] | undefined;
	// 一覧が取得できなかったときのメッセージ
	loadError: string;
	// この画面で削除したメモ（中のメモ・セクションごと消したメモも）の ID
	// 開いていたメモを消すと、メモの画面へ移る前の一瞬「メモが見つかりません」が出てしまうので、消したメモならそれを出さないために使う
	removedIds: ReadonlySet<number>;
	// メモを作り、一覧に足す（親を渡すと、そのメモの中の一番上。渡さなければ、そのセクション（null は「メモ」）の一番上）。作れなかったら undefined
	createMemo: (parentId?: number | null, sectionId?: number | null) => Promise<Article | undefined>;
	// エディターで書き換えたタイトル・本文（入力のたび）と、保存して返ってきた更新日時を、一覧にも反映する
	// （サイドバーのタイトルがすぐ変わり、メモを開き直したときに最新の更新日時が出るように）。渡した項目だけを変える
	updateMemo: (id: number, changes: Partial<Pick<Article, "title" | "content" | "updatedAt">>) => void;
	// 一覧から消す（中のメモ（子・孫…）も消す。API の削除も中のメモを一緒に消すため）
	removeMemo: (id: number) => void;
	// ある親（null なら、そのセクションの一番上の階層）の中で、ドラッグしたあとの並び順（メモの ID を上から順に）にして、保存する
	reorderMemos: (parentId: number | null, sectionId: number | null, ids: number[]) => void;
	// メモを、別の親の中（null なら、そのセクションの一番上の階層）の index 番目へ動かして、保存する。動かせたら true
	moveMemo: (id: number, parentId: number | null, sectionId: number | null, index: number) => Promise<boolean>;
	// セクションを作り、一番下に足す。作れなかったら undefined
	createSection: (name: string) => Promise<Section | undefined>;
	// セクションの名前を変える。変えられたら true
	renameSection: (id: number, name: string) => Promise<boolean>;
	// セクションを消し、中のメモも一覧から消す。消せたら true
	removeSection: (id: number) => Promise<boolean>;
	// セクションを、渡した並び順（ID を上から順に）にして、保存する
	reorderSections: (ids: number[]) => void;
};

const MemosContext = createContext<MemosContextValue | undefined>(undefined);

export const MemosProvider = ({ children }: { children: ReactNode }) => {
	const api = useApi();
	const [memos, setMemos] = useState<Article[] | undefined>(undefined);
	const [sections, setSections] = useState<Section[] | undefined>(undefined);
	const [loadError, setLoadError] = useState("");
	const [removedIds, setRemovedIds] = useState<ReadonlySet<number>>(() => new Set());

	// 一覧から消し、消したことを覚えておく
	const forget = useCallback((ids: Set<number>) => {
		setRemovedIds((current) => new Set([...current, ...ids]));
		setMemos((current) => current?.filter((item) => !ids.has(item.id)));
	}, []);

	// メモとセクションの一覧を取得する（API がサイドバーの並び順で返す。メモは本文も入っているので、開くときに取り直さない）
	const load = useCallback(
		() =>
			Promise.all([api("/articles"), api("/sections")])
				.then(async ([memosResponse, sectionsResponse]) => {
					// ログイン情報は useApi が消し、サインイン画面へは useRequireLogin が移す
					if (memosResponse.status === 401 || sectionsResponse.status === 401) return;
					if (!memosResponse.ok || !sectionsResponse.ok) throw new Error();
					const memosData: ListArticlesResponse = await memosResponse.json();
					const sectionsData: ListSectionsResponse = await sectionsResponse.json();
					setMemos(memosData.items);
					setSections(sectionsData.items);
				})
				.catch(() => setLoadError(errorMessage)),
		[api],
	);

	useEffect(() => {
		load();
	}, [load]);

	const createMemo = useCallback(
		async (parentId: number | null = null, sectionId: number | null = null) => {
			// タイトルは空で作る（押した瞬間に書き始められるように。画面では「無題」と表示する）
			const response = await api("/articles", {
				method: "POST",
				body: JSON.stringify({ title: "", content: [], parentId, sectionId }),
			});
			if (!response.ok) return undefined;
			const memo: Article = await response.json();
			setMemos((current) => [memo, ...(current ?? [])]);
			return memo;
		},
		[api],
	);

	// 親や並び順は、エディターが開いている間にサイドバーで変わることがあるので、エディターの持っている古い値で上書きしない
	const updateMemo = useCallback((id: number, changes: Partial<Pick<Article, "title" | "content" | "updatedAt">>) => {
		setMemos((current) => current?.map((item) => (item.id === id ? { ...item, ...changes } : item)));
	}, []);

	const removeMemo = useCallback(
		(id: number) => {
			if (memos) forget(descendantIdsOf(memos, id).add(id));
		},
		[memos, forget],
	);

	// 並べ替え・移動で、保存がうまくいかなかったときの共通の扱い
	// 409・404・400：別のタブで変わったなどで、この画面の一覧が古い・動かせない。理由を出して、一覧を取り直す
	// 通信はできたがそれ以外のエラー：元に戻す（restore）
	const recover = useCallback(
		async (response: Response, restore: () => void, conflictMessage: string) => {
			if (response.status === 409 || response.status === 404 || response.status === 400) {
				const body: { message?: string } = await response.json().catch(() => ({}));
				toast.error(response.status === 409 ? conflictMessage : (body.message ?? errorMessage));
				await load();
				return;
			}
			restore();
			toast.error(errorMessage);
		},
		[load],
	);

	const reorderMemos = useCallback(
		async (parentId: number | null, sectionId: number | null, ids: number[]) => {
			if (!memos) return;
			// 先に画面の並びを変えてから保存する（API の返事を待たずに、落とした場所にすぐ並ぶように）
			// その親の子を、新しい順番で先頭に集める（兄弟の中での順番だけが意味を持つので、ほかのメモの位置は変わらない）
			const previous = memos;
			const byId = new Map(memos.map((memo) => [memo.id, memo]));
			const sorted = new Set(ids);
			setMemos([...ids.flatMap((id) => byId.get(id) ?? []), ...memos.filter((memo) => !sorted.has(memo.id))]);
			try {
				const response = await api("/articles/order", {
					method: "PUT",
					body: JSON.stringify({ parentId, sectionId, ids }),
				});
				if (response.status === 401) return; // ログイン情報は useApi が消し、サインイン画面へは useRequireLogin が移す
				if (!response.ok) {
					await recover(
						response,
						() => setMemos(previous),
						"メモの一覧が変わっていたので、読み込み直しました。もう一度並べ替えてください",
					);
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
		async (id: number, parentId: number | null, sectionId: number | null, index: number) => {
			if (!memos) return false;
			// 並べ替えと同じく、先に画面を変えてから保存する
			const previous = memos;
			setMemos(moveInList(memos, id, parentId, sectionId, index));
			try {
				const response = await api(`/articles/${id}/move`, {
					method: "PUT",
					body: JSON.stringify({ parentId, sectionId, index }),
				});
				if (response.status === 401) return false;
				if (!response.ok) {
					await recover(response, () => setMemos(previous), errorMessage);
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

	const createSection = useCallback(
		async (name: string) => {
			const response = await api("/sections", { method: "POST", body: JSON.stringify({ name }) });
			if (!response.ok) return undefined;
			const section: Section = await response.json();
			// 新しいセクションは一番下（API と同じ）
			setSections((current) => [...(current ?? []), section]);
			return section;
		},
		[api],
	);

	const renameSection = useCallback(
		async (id: number, name: string) => {
			const response = await api(`/sections/${id}`, { method: "PUT", body: JSON.stringify({ name }) });
			if (!response.ok) return false;
			const section: Section = await response.json();
			setSections((current) => current?.map((item) => (item.id === id ? section : item)));
			return true;
		},
		[api],
	);

	const removeSection = useCallback(
		async (id: number) => {
			const response = await api(`/sections/${id}`, { method: "DELETE" });
			// 404 はすでに消えているので、成功と同じく一覧から消す
			if (!response.ok && response.status !== 404) return false;
			setSections((current) => current?.filter((item) => item.id !== id));
			// 中のメモ（子・孫も）は、DB でも一緒に消えている
			if (memos) forget(sectionMemoIdsOf(memos, id));
			return true;
		},
		[api, memos, forget],
	);

	const reorderSections = useCallback(
		async (ids: number[]) => {
			if (!sections) return;
			// メモの並べ替えと同じく、先に画面を変えてから保存する
			const previous = sections;
			const byId = new Map(sections.map((section) => [section.id, section]));
			setSections(ids.flatMap((id) => byId.get(id) ?? []));
			try {
				const response = await api("/sections/order", { method: "PUT", body: JSON.stringify({ ids }) });
				if (response.status === 401) return;
				if (!response.ok) {
					await recover(
						response,
						() => setSections(previous),
						"セクションの一覧が変わっていたので、読み込み直しました。もう一度並べ替えてください",
					);
				}
			} catch {
				setSections(previous);
				toast.error(errorMessage);
			}
		},
		[api, sections, recover],
	);

	return (
		<MemosContext.Provider
			value={{
				memos,
				sections,
				loadError,
				removedIds,
				createMemo,
				updateMemo,
				removeMemo,
				reorderMemos,
				moveMemo,
				createSection,
				renameSection,
				removeSection,
				reorderSections,
			}}
		>
			{children}
		</MemosContext.Provider>
	);
};

export const useMemos = () => {
	const value = useContext(MemosContext);
	if (!value) throw new Error("useMemos は MemosProvider の中で使う");
	return value;
};

// サイドバーの並び順の、「メモ」（null）とセクションの ID（移動先やリンクの候補を、サイドバーと同じ順に並べるのに使う）
export const sectionIdsOf = (sections: Section[] | undefined): (number | null)[] => [
	null,
	...(sections ?? []).map((section) => section.id),
];
