"use client";
import { type KeyboardEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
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
import MemoTree from "@/app/components/MemoTree";
import MoveMemoDialog from "@/app/components/MoveMemoDialog";
import { errorMessage, useMemos } from "@/app/contexts/memos";
import { useApi } from "@/app/hooks/useApi";
import { useCreateMemo } from "@/app/hooks/useCreateMemo";
import { useExpandedMemos } from "@/app/hooks/useExpandedMemos";
import { useHoldSpaceToDrop } from "@/app/hooks/useHoldSpaceToDrop";
import { useLoginData } from "@/app/hooks/useLoginData";
import { apiFetch } from "@/app/lib/api";
import { titleOf } from "@/app/lib/format";
import { ancestorsOf, descendantIdsOf } from "@/app/lib/memoTree";
import type { Article } from "@/app/types/Article";

/**
 * 左のサイドバー：ユーザーのメニュー、新しいメモ、メモの一覧（木の形。開閉・中にメモを作る・移動・削除。ドラッグで並べ替えられる）
 */
export default function Sidebar() {
	const router = useRouter();
	const params = useParams<{ id?: string }>();
	const api = useApi();
	const { loginData, setLoginData } = useLoginData();
	const { memos, loadError, removeMemo, reorderMemos, moveMemo } = useMemos();
	const { create, creating } = useCreateMemo();
	const { expanded, toggle, expand, collapse } = useExpandedMemos();
	// キーボードで、Space を押したまま運んで離したら置けるようにする
	const { listRef, setKeyboardDragging, isKeyboardDragging } = useHoldSpaceToDrop();
	// 削除の確認ダイアログ・移動のダイアログを出しているメモ
	const [deleting, setDeleting] = useState<Article | undefined>(undefined);
	const [moving, setMoving] = useState<Article | undefined>(undefined);
	const currentId = Number(params.id);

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
	const move = async (memo: Article, parentId: number | null) => {
		setMoving(undefined);
		if (!memos) return;
		const parent = memos.find((item) => item.id === parentId);
		if (!(await moveMemo(memo.id, parentId, 0))) return;
		// 移動先が見えるように開く
		if (parentId !== null) expand([...ancestorsOf(memos, parentId).map((item) => item.id), parentId]);
		toast.success(
			parent
				? `「${titleOf(memo)}」を「${titleOf(parent)}」の中へ移動しました`
				: `「${titleOf(memo)}」を一番上の階層へ移動しました`,
		);
	};

	const remove = async (memo: Article) => {
		setDeleting(undefined);
		// 中のメモも消えるので、開いていたメモが中にあったかを、消す前に調べておく
		const removed = memos ? descendantIdsOf(memos, memo.id).add(memo.id) : new Set([memo.id]);
		try {
			const response = await api(`/articles/${memo.id}`, { method: "DELETE" });
			if (response.status === 401) return; // サインイン画面への移動は useApi に任せる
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
					onClick={() => create()}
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
					<div ref={listRef} onKeyDown={handleKeyDown}>
						<MemoTree
							parentId={null}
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
					</div>
				)}
			</nav>

			<DeleteMemoDialog
				memo={deleting}
				descendantCount={deleting && memos ? descendantIdsOf(memos, deleting.id).size : 0}
				onCancel={() => setDeleting(undefined)}
				onConfirm={remove}
			/>
			<MoveMemoDialog
				memo={moving}
				memos={memos ?? []}
				onCancel={() => setMoving(undefined)}
				onConfirm={move}
			/>
		</aside>
	);
}
