"use client";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ChevronsUpDownIcon, LogOutIcon, PlusIcon, SettingsIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import BrandLogo from "@/app/components/BrandLogo";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import DeleteMemoDialog from "@/app/components/DeleteMemoDialog";
import MemoTree from "@/app/components/MemoTree";
import DeleteSectionDialog from "@/app/components/DeleteSectionDialog";
import MoveMemoDialog, { type MoveDestination } from "@/app/components/MoveMemoDialog";
import SearchBox from "@/app/components/SearchBox";
import SearchResults from "@/app/components/SearchResults";
import SectionHeading from "@/app/components/SectionHeading";
import SectionNameDialog from "@/app/components/SectionNameDialog";
import { errorMessage, useMemos } from "@/app/contexts/memos";
import { useApi } from "@/app/hooks/useApi";
import { useCreateMemo } from "@/app/hooks/useCreateMemo";
import { useExpandedMemos } from "@/app/hooks/useExpandedMemos";
import { useHoldSpaceToDrop } from "@/app/hooks/useHoldSpaceToDrop";
import { useLoginData } from "@/app/hooks/useLoginData";
import { apiFetch } from "@/app/lib/api";
import { titleOf } from "@/app/lib/format";
import { type SearchScope, searchMemos } from "@/app/lib/memoSearch";
import { ancestorsOf, descendantIdsOf, sectionMemoIdsOf } from "@/app/lib/memoTree";
import type { Article } from "@/app/types/Article";
import type { Section } from "@/app/types/Section";

// セクションの名前のダイアログ：新しく作るか、名前を変えるか
type Naming = { mode: "create" } | { mode: "rename"; section: Section };

/**
 * 左のサイドバー：ロゴと新しいメモ、検索、メモの一覧（木の形。開閉・中にメモを作る・移動・削除。ドラッグで並べ替えられる）
 * 一覧は、決まった置き場所の「メモ」と、ユーザーが作ったセクション（名前の変更・並べ替え・削除ができる）の見出しで分ける
 * 一番下に、ユーザーのメニュー（設定・ログアウト）
 */
export default function Sidebar() {
	const router = useRouter();
	const params = useParams<{ id?: string }>();
	const api = useApi();
	const { loginData, setLoginData } = useLoginData();
	const {
		memos,
		sections,
		loadError,
		removeMemo,
		reorderMemos,
		moveMemo,
		createSection,
		renameSection,
		removeSection,
		reorderSections,
	} = useMemos();
	const { create, creating } = useCreateMemo();
	const { expanded, toggle, expand, collapse } = useExpandedMemos();
	// キーボードで、Space を押したまま運んで離したら置けるようにする
	const { listRef, setKeyboardDragging, isKeyboardDragging } = useHoldSpaceToDrop();
	// 削除の確認ダイアログ・移動のダイアログを出しているメモ
	const [deleting, setDeleting] = useState<Article | undefined>(undefined);
	const [moving, setMoving] = useState<Article | undefined>(undefined);
	// セクションの名前のダイアログ・削除の確認ダイアログ
	const [naming, setNaming] = useState<Naming | undefined>(undefined);
	// 名前のダイアログを開くたびに数を増やし、key にして作り直す（入力を初めの値に戻すため）
	const [namingKey, setNamingKey] = useState(0);
	const [deletingSection, setDeletingSection] = useState<Section | undefined>(undefined);
	const currentId = Number(params.id);

	// 検索：言葉を入れると、メモの木の代わりに結果を出す。メモを開いても言葉と結果は残る（このサイドバーはメモを切り替えても作り直さないため）
	const [query, setQuery] = useState("");
	const [scope, setScope] = useState<SearchScope>({ kind: "all" });
	const searchInputRef = useRef<HTMLInputElement>(null);
	const resultsRef = useRef<HTMLUListElement>(null);
	const searching = query.trim() !== "";
	// 範囲のセクションが消えたら、すべてのメモから探す
	const activeScope = useMemo<SearchScope>(
		() =>
			scope.kind === "section" && scope.sectionId !== null && !sections?.some((section) => section.id === scope.sectionId)
				? { kind: "all" }
				: scope,
		[scope, sections],
	);
	// 一覧（入力のたびに変わる）か、言葉か、範囲が変わったときだけ探し直す
	const results = useMemo(
		() => (memos && sections && searching ? searchMemos(memos, sections, query, activeScope) : []),
		[memos, sections, searching, query, activeScope],
	);

	// ⌘K（Windows は Ctrl+K）で、どこからでも検索の欄へ移る
	useEffect(() => {
		const onKeyDown = (event: globalThis.KeyboardEvent) => {
			if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
			event.preventDefault();
			searchInputRef.current?.focus();
			searchInputRef.current?.select();
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, []);

	// 検索の欄のキー操作：↓ で結果へ移る、Enter で 1 件目を開く、Esc で言葉を消す
	const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.nativeEvent.isComposing) return; // 日本語の変換中の Enter などは、変換に使う
		if (event.key === "ArrowDown") {
			event.preventDefault();
			resultsRef.current?.querySelector("a")?.focus();
		} else if (event.key === "Enter" && results.length > 0) {
			event.preventDefault();
			router.push(`/memos/${results[0].memo.id}`);
		} else if (event.key === "Escape") {
			event.preventDefault();
			setQuery("");
		}
	};

	// セクションの見出しの「…」→「このセクション内を検索」：範囲をそのセクションにして、検索の欄へ移る
	const searchInSection = (sectionId: number | null) => {
		setScope({ kind: "section", sectionId });
		searchInputRef.current?.focus();
		searchInputRef.current?.select();
	};

	// 開いているメモの親・祖父母…を開く（URL を直接開いたときや、中にメモを作ったときに、サイドバーでも見えるように）
	// 親の並びが変わったときだけ動かす（入力のたびに動かすと、閉じた親がすぐ開いてしまう）
	const ancestorIds = memos ? ancestorsOf(memos, currentId).map((memo) => memo.id) : [];
	const ancestorKey = ancestorIds.join(",");
	useEffect(() => {
		if (ancestorKey) expand(ancestorKey.split(",").map(Number));
	}, [ancestorKey, expand]);

	/**
	 * キーボードでの操作（持ち上げている間の ↑↓ は、dnd-kit が「動かす」に使うので何もしない）
	 * - ↑↓：前後のメモへフォーカスを移す（Enter で開く）
	 * - →：中のメモを開く ←：閉じる（閉じていれば、親のメモへフォーカスを移す）
	 */
	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (isKeyboardDragging() || !memos) return;
		const links = [...(listRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-memo-id]") ?? [])];
		const current = links.findIndex((link) => link === document.activeElement);
		if (current === -1) return;
		const memo = memos.find((item) => item.id === Number(links[current].dataset.memoId));
		if (!memo) return;
		const hasChildren = memos.some((item) => item.parentId === memo.id);

		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault(); // ページのスクロールを止める
			links[current + (event.key === "ArrowDown" ? 1 : -1)]?.focus();
		} else if (event.key === "ArrowRight" && hasChildren) {
			event.preventDefault();
			expand([memo.id]);
		} else if (event.key === "ArrowLeft") {
			event.preventDefault();
			if (hasChildren && expanded.has(memo.id)) collapse(memo.id);
			else links.find((link) => Number(link.dataset.memoId) === memo.parentId)?.focus();
		}
	};

	// 「＋」：メモの中にメモを作って開く（中が見えるように、親を開いておく）
	const createChild = (memo: Article) => {
		expand([memo.id]);
		create(memo.id);
	};

	// 「移動」：移動先の中の一番上に置く
	const move = async (memo: Article, { parentId, sectionId }: MoveDestination) => {
		setMoving(undefined);
		if (!memos) return;
		const parent = memos.find((item) => item.id === parentId);
		const section = sections?.find((item) => item.id === sectionId);
		if (!(await moveMemo(memo.id, parentId, sectionId, 0))) return;
		// 移動先が見えるように開く
		if (parentId !== null) expand([...ancestorsOf(memos, parentId).map((item) => item.id), parentId]);
		toast.success(
			parent
				? `「${titleOf(memo)}」を「${titleOf(parent)}」の中へ移動しました`
				: `「${titleOf(memo)}」を「${section?.name ?? "メモ"}」へ移動しました`,
		);
	};

	const openNaming = (value: Naming) => {
		setNamingKey((key) => key + 1);
		setNaming(value);
	};

	// セクションの名前のダイアログで「作成」「変更」を押したとき。失敗したら、入力を残したままダイアログを開いておく
	const submitName = async (name: string) => {
		if (!naming) return;
		const done =
			naming.mode === "create"
				? (await createSection(name).catch(() => undefined)) !== undefined
				: await renameSection(naming.section.id, name).catch(() => false);
		if (!done) {
			toast.error(errorMessage);
			return;
		}
		setNaming(undefined);
		toast.success(naming.mode === "create" ? `セクション「${name}」を作りました` : "セクションの名前を変えました");
	};

	// 「上へ」「下へ」：となりのセクションと入れ替える
	const swapSection = (index: number, offset: number) => {
		if (!sections) return;
		const ids = sections.map((section) => section.id);
		[ids[index], ids[index + offset]] = [ids[index + offset], ids[index]];
		reorderSections(ids);
	};

	const deleteSection = async (section: Section) => {
		setDeletingSection(undefined);
		// 中のメモも消えるので、開いていたメモが中にあったかを、消す前に調べておく
		const removed = memos ? sectionMemoIdsOf(memos, section.id) : new Set<number>();
		if (!(await removeSection(section.id).catch(() => false))) {
			toast.error(errorMessage);
			return;
		}
		if (removed.has(currentId)) router.push("/memos");
		toast.success(`セクション「${section.name}」を削除しました`);
	};

	const remove = async (memo: Article) => {
		setDeleting(undefined);
		// 中のメモも消えるので、開いていたメモが中にあったかを、消す前に調べておく
		const removed = memos ? descendantIdsOf(memos, memo.id).add(memo.id) : new Set([memo.id]);
		try {
			const response = await api(`/articles/${memo.id}`, { method: "DELETE" });
			if (response.status === 401) return; // ログイン情報は useApi が消し、サインイン画面へは useRequireLogin が移す
			// 404 はすでに消えているので、成功と同じく一覧から消す
			if (!response.ok && response.status !== 404) throw new Error();
			removeMemo(memo.id);
			// 開いていたメモ（またはその親）を消したら、何も開いていない状態に戻す
			if (removed.has(currentId)) router.push("/memos");
			toast.success(`「${titleOf(memo)}」を削除しました`);
		} catch {
			toast.error(errorMessage);
		}
	};

	// httpOnly の Cookie は JavaScript から消せないので、API に消してもらう
	const logout = async () => {
		await apiFetch("/auth/signout", { method: "POST" }).catch(() => {
			// 通信エラーでも、画面はログアウトした状態にする
		});
		// サインイン画面へは、メモの画面の useRequireLogin が移す（ここでも移すと、2 つの移動がぶつかる）
		setLoginData(undefined);
	};

	return (
		<aside className="flex h-full w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground">
			<div className="grid gap-3 p-3">
				<BrandLogo className="px-1 pt-1" />
				<Button className="w-full shadow-sm" onClick={() => create()} disabled={creating}>
					<PlusIcon />
					新しいメモ
				</Button>
				{sections && (
					<SearchBox
						query={query}
						onQueryChange={setQuery}
						scope={activeScope}
						onScopeChange={setScope}
						sections={sections}
						inputRef={searchInputRef}
						onKeyDown={handleSearchKeyDown}
					/>
				)}
			</div>

			<nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="メモの一覧">
				{loadError && <p className="px-2 text-sm text-destructive">{loadError}</p>}
				{(memos === undefined || sections === undefined) && !loadError && (
					<p className="px-2 text-sm text-muted-foreground">読み込み中…</p>
				)}

				{memos && sections && searching && (
					<SearchResults
						results={results}
						currentId={currentId}
						listRef={resultsRef}
						onLeaveTop={() => searchInputRef.current?.focus()}
					/>
				)}

				{memos && sections && !searching && (
					// キーボードの ↑↓ は、セクションをまたいで、上から順にメモを移る（handleKeyDown がこの中のリンクを順に見るため）
					<div ref={listRef} onKeyDown={handleKeyDown} className="space-y-2">
						{[{ id: null, name: "メモ" }, ...sections].map((place, index) => {
							const sectionIndex = index - 1;
							const isEmpty = !memos.some((memo) => memo.parentId === null && memo.sectionId === place.id);
							return (
								<section key={place.id ?? "memo"} aria-label={place.name}>
									<SectionHeading
										name={place.name}
										onCreateMemo={() => create(null, place.id)}
										onSearch={() => searchInSection(place.id)}
										menu={
											place.id === null
												? undefined
												: {
														onRename: () => openNaming({ mode: "rename", section: sections[sectionIndex] }),
														onMoveUp: sectionIndex > 0 ? () => swapSection(sectionIndex, -1) : undefined,
														onMoveDown:
															sectionIndex < sections.length - 1
																? () => swapSection(sectionIndex, 1)
																: undefined,
														onDelete: () => setDeletingSection(sections[sectionIndex]),
													}
										}
									/>
									{isEmpty && <p className="px-2 py-1 text-xs text-muted-foreground">メモがありません</p>}
									<MemoTree
										parentId={null}
										sectionId={place.id}
										depth={0}
										shared={{
											memos,
											currentId,
											expanded,
											onToggle: (memo) => toggle(memo.id),
											onCreateChild: createChild,
											onMove: setMoving,
											onDelete: setDeleting,
											reorderMemos,
											setKeyboardDragging,
										}}
									/>
								</section>
							);
						})}
					</div>
				)}

				{memos && sections && !searching && (
					<Button
						variant="ghost"
						size="sm"
						className="mt-3 w-full justify-start gap-2 px-2 text-muted-foreground hover:bg-sidebar-accent"
						onClick={() => openNaming({ mode: "create" })}
					>
						<PlusIcon />
						セクションを追加
					</Button>
				)}
			</nav>

			{/* ユーザーのメニューは下に置く（上はロゴと「新しいメモ」。よく使う操作を上にまとめる） */}
			<div className="border-t border-sidebar-border p-2">
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" className="h-11 w-full justify-start gap-2 px-2 hover:bg-sidebar-accent">
							<span className="flex size-7 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
								{loginData?.name.slice(0, 1)}
							</span>
							<span className="grid min-w-0 text-left leading-tight">
								<span className="truncate text-sm">{loginData?.name}</span>
								<span className="truncate text-xs font-normal text-muted-foreground">{loginData?.email}</span>
							</span>
							<ChevronsUpDownIcon className="ml-auto text-muted-foreground" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent side="top" align="start" className="w-60">
						<DropdownMenuItem onSelect={() => router.push("/settings")}>
							<SettingsIcon />
							設定
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={logout}>
							<LogOutIcon />
							ログアウト
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</div>

			<DeleteMemoDialog
				memo={deleting}
				descendantCount={deleting && memos ? descendantIdsOf(memos, deleting.id).size : 0}
				onCancel={() => setDeleting(undefined)}
				onConfirm={remove}
			/>
			<MoveMemoDialog
				memo={moving}
				memos={memos ?? []}
				sections={sections ?? []}
				onCancel={() => setMoving(undefined)}
				onConfirm={move}
			/>
			<SectionNameDialog
				key={namingKey}
				open={naming !== undefined}
				title={naming?.mode === "rename" ? "セクションの名前を変更" : "セクションを追加"}
				initialName={naming?.mode === "rename" ? naming.section.name : ""}
				submitLabel={naming?.mode === "rename" ? "変更する" : "追加する"}
				onCancel={() => setNaming(undefined)}
				onSubmit={submitName}
			/>
			<DeleteSectionDialog
				section={deletingSection}
				memoCount={deletingSection && memos ? sectionMemoIdsOf(memos, deletingSection.id).size : 0}
				onCancel={() => setDeletingSection(undefined)}
				onConfirm={deleteSection}
			/>
		</aside>
	);
}
