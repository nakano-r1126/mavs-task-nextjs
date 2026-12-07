"use client";
import { type KeyboardEvent, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
	DndContext,
	type DragEndEvent,
	KeyboardSensor,
	PointerSensor,
	closestCenter,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
	SortableContext,
	arrayMove,
	sortableKeyboardCoordinates,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { ChevronsUpDownIcon, LogOutIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import DeleteMemoDialog from "@/app/components/DeleteMemoDialog";
import MemoListItem from "@/app/components/MemoListItem";
import { errorMessage, useMemos } from "@/app/contexts/memos";
import { useApi } from "@/app/hooks/useApi";
import { useCreateMemo } from "@/app/hooks/useCreateMemo";
import { useHoldSpaceToDrop } from "@/app/hooks/useHoldSpaceToDrop";
import { useLoginData } from "@/app/hooks/useLoginData";
import { apiFetch } from "@/app/lib/api";
import { titleOf } from "@/app/lib/format";
import type { Article } from "@/app/types/Article";

// 並べ替えの様子を、画面を読み上げるソフトに日本語で伝える（dnd-kit の初期値は英語）
const dndAccessibility = {
	screenReaderInstructions: {
		draggable: "Space キーで持ち上げ、上下の矢印キーで動かし、Space キーで置きます。Esc キーで取り消します",
	},
	announcements: {
		onDragStart: () => "メモを持ち上げました",
		onDragOver: () => "メモを動かしています",
		onDragEnd: () => "メモを置きました",
		onDragCancel: () => "並べ替えを取り消しました",
	},
};

/**
 * ドラッグして指を離したときに起きるクリックで、メモ（リンク）が開かないようにする
 * dnd-kit はドラッグ中のクリックを React に届けない（stopPropagation）が、リンクを開くというブラウザの標準の動きは止めない。
 * そこで、document より先にクリックを受け取る window で、次の 1 回のクリックの標準の動きを止める（preventDefault）
 * 離した場所が一覧の外などでクリックが起きなかったときは、次に押し始めたときに外す（普通のクリックまで止めないように）
 */
const preventNextClick = () => {
	const prevent = (event: MouseEvent) => {
		event.preventDefault();
		removeListeners();
	};
	const removeListeners = () => {
		window.removeEventListener("click", prevent, true);
		window.removeEventListener("pointerdown", removeListeners, true);
	};
	window.addEventListener("click", prevent, true);
	window.addEventListener("pointerdown", removeListeners, true);
};

/**
 * 左のサイドバー：ユーザーのメニュー、新しいメモ、メモの一覧（削除ボタン付き。ドラッグで並べ替えられる）
 */
export default function Sidebar() {
	const router = useRouter();
	const params = useParams<{ id?: string }>();
	const api = useApi();
	const { loginData, setLoginData } = useLoginData();
	const { memos, loadError, removeMemo, reorderMemos } = useMemos();
	const { create, creating } = useCreateMemo();
	// キーボードで、Space を押したまま運んで離したら置けるようにする
	const { listRef, setKeyboardDragging, isKeyboardDragging } = useHoldSpaceToDrop();

	// ↑↓ で、前後のメモにフォーカスを移す（Enter で開く）。持ち上げている間の ↑↓ は、dnd-kit が「動かす」に使うので何もしない
	const moveFocus = (event: KeyboardEvent<HTMLUListElement>) => {
		if (isKeyboardDragging() || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
		const links = [...(listRef.current?.querySelectorAll<HTMLAnchorElement>("li > a") ?? [])];
		const current = links.findIndex((link) => link === document.activeElement);
		if (current === -1) return;
		const next = links[current + (event.key === "ArrowDown" ? 1 : -1)];
		event.preventDefault(); // ページのスクロールを止める
		next?.focus();
	};
	// 削除の確認ダイアログを出しているメモ
	const [deleting, setDeleting] = useState<Article | undefined>(undefined);
	const currentId = Number(params.id);

	const sensors = useSensors(
		// 5px 動かしてから、ドラッグを始める（ただのクリックでは、これまでどおりメモを開く）
		useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
			// 持ち上げるのは Space だけ（初期設定では Enter でも持ち上がるが、リンクの Enter は「メモを開く」のまま残す）
			keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
		}),
	);

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		setKeyboardDragging(false);
		if (!memos || !over || active.id === over.id) return;
		const from = memos.findIndex((memo) => memo.id === active.id);
		const to = memos.findIndex((memo) => memo.id === over.id);
		reorderMemos(arrayMove(memos, from, to).map((memo) => memo.id));
	};

	const remove = async (memo: Article) => {
		setDeleting(undefined);
		try {
			const response = await api(`/articles/${memo.id}`, { method: "DELETE" });
			if (response.status === 401) return; // サインイン画面への移動は useApi に任せる
			// 404 はすでに消えているので、成功と同じく一覧から消す
			if (!response.ok && response.status !== 404) throw new Error();
			removeMemo(memo.id);
			// 開いていたメモを消したら、何も開いていない状態に戻す
			if (memo.id === currentId) router.push("/memos");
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
		setLoginData(undefined);
		router.push("/signin");
	};

	return (
		<aside className="flex h-full w-64 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground">
			<div className="p-2">
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" className="h-10 w-full justify-start gap-2 px-2">
							<span className="flex size-6 items-center justify-center rounded-md bg-primary text-xs text-primary-foreground">
								{loginData?.name.slice(0, 1)}
							</span>
							<span className="truncate">{loginData?.name}</span>
							<ChevronsUpDownIcon className="ml-auto text-muted-foreground" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="start" className="w-60">
						<DropdownMenuLabel className="truncate font-normal text-muted-foreground">
							{loginData?.email}
						</DropdownMenuLabel>
						<DropdownMenuSeparator />
						<DropdownMenuItem onSelect={logout}>
							<LogOutIcon />
							ログアウト
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>

				<Button
					variant="ghost"
					className="mt-1 w-full justify-start gap-2 px-2 text-muted-foreground"
					onClick={create}
					disabled={creating}
				>
					<PlusIcon />
					新しいメモ
				</Button>
			</div>

			<p className="px-4 pb-1 pt-3 text-xs font-medium text-muted-foreground">メモ</p>

			<nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="メモの一覧">
				{loadError && <p className="px-2 text-sm text-destructive">{loadError}</p>}
				{memos === undefined && !loadError && (
					<p className="px-2 text-sm text-muted-foreground">読み込み中…</p>
				)}
				{memos?.length === 0 && <p className="px-2 text-sm text-muted-foreground">メモがありません</p>}

				{memos && (
					<DndContext
						// サーバーで作った HTML と、ブラウザでの表示の id をそろえる（ないと読み込み時に警告が出る）
						id="memo-list"
						sensors={sensors}
						collisionDetection={closestCenter}
						// 上下にだけ、一覧の中でだけ動かせる
						modifiers={[restrictToVerticalAxis, restrictToParentElement]}
						accessibility={dndAccessibility}
						onDragStart={({ activatorEvent }) => {
							if (activatorEvent instanceof KeyboardEvent) {
								setKeyboardDragging(true);
								return;
							}
							// マウスや指で動かしたときだけ（キーボードでは、離したときのクリックが起きない）
							preventNextClick();
						}}
						onDragEnd={handleDragEnd}
						onDragCancel={() => setKeyboardDragging(false)}
					>
						<SortableContext items={memos.map((memo) => memo.id)} strategy={verticalListSortingStrategy}>
							<ul ref={listRef} className="space-y-0.5" onKeyDown={moveFocus}>
								{memos.map((memo) => (
									<MemoListItem
										key={memo.id}
										memo={memo}
										active={memo.id === currentId}
										onDelete={setDeleting}
									/>
								))}
							</ul>
						</SortableContext>
					</DndContext>
				)}
			</nav>

			<DeleteMemoDialog memo={deleting} onCancel={() => setDeleting(undefined)} onConfirm={remove} />
		</aside>
	);
}
