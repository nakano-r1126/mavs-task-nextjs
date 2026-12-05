"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronsUpDownIcon, FileTextIcon, LogOutIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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
import { errorMessage, useMemos } from "@/app/contexts/memos";
import { useApi } from "@/app/hooks/useApi";
import { useCreateMemo } from "@/app/hooks/useCreateMemo";
import { useLoginData } from "@/app/hooks/useLoginData";
import { apiFetch } from "@/app/lib/api";
import { titleOf } from "@/app/lib/format";
import type { Article } from "@/app/types/Article";

/**
 * 左のサイドバー：ユーザーのメニュー、新しいメモ、メモの一覧（削除ボタン付き）
 */
export default function Sidebar() {
	const router = useRouter();
	const params = useParams<{ id?: string }>();
	const api = useApi();
	const { loginData, setLoginData } = useLoginData();
	const { memos, loadError, removeMemo } = useMemos();
	const { create, creating } = useCreateMemo();
	// 削除の確認ダイアログを出しているメモ
	const [deleting, setDeleting] = useState<Article | undefined>(undefined);
	const currentId = Number(params.id);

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

				<ul className="space-y-0.5">
					{memos?.map((memo) => {
						const active = memo.id === currentId;
						return (
							<li key={memo.id} className="group relative">
								<Link
									href={`/memos/${memo.id}`}
									aria-current={active ? "page" : undefined}
									className={cn(
										"flex h-8 items-center gap-2 rounded-md pl-2 pr-8 text-sm hover:bg-sidebar-accent",
										active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
									)}
								>
									<FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
									<span className={cn("truncate", !memo.title && "text-muted-foreground")}>
										{titleOf(memo)}
									</span>
								</Link>
								{/* 削除ボタンはリンクの外に置き、押してもメモを開かないようにする。マウスを乗せた行と、開いている行に出す */}
								<Button
									variant="ghost"
									size="icon-xs"
									aria-label={`「${titleOf(memo)}」を削除`}
									onClick={() => setDeleting(memo)}
									className={cn(
										"absolute right-1 top-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100",
										active && "opacity-100",
									)}
								>
									<Trash2Icon />
								</Button>
							</li>
						);
					})}
				</ul>
			</nav>

			<DeleteMemoDialog memo={deleting} onCancel={() => setDeleting(undefined)} onConfirm={remove} />
		</aside>
	);
}
