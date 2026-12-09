"use client";
import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRightIcon, FileTextIcon, FolderInputIcon, MoreHorizontalIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { titleOf } from "@/app/lib/format";
import type { Article } from "@/app/types/Article";

// 1 階層ごとに、右へずらす幅（px）。ドラッグで左右にずらして深さを変えるときも、この幅で 1 段
export const indentPerDepth = 12;

type Props = {
	memo: Article;
	// 階層の深さ（一番上が 0）。ドラッグ中のメモは、落とす先の深さ
	depth: number;
	// 開いているメモか
	active: boolean;
	// 中にメモがあるか（あれば開閉の ▶ を出す）
	hasChildren: boolean;
	// 中のメモを開いているか
	expanded: boolean;
	onToggle: (memo: Article) => void;
	// 「＋」：このメモの中にメモを作る
	onCreateChild: (memo: Article) => void;
	// 「…」のメニューの「移動」
	onMove: (memo: Article) => void;
	// 「…」のメニューの「削除」
	onDelete: (memo: Article) => void;
};

/**
 * サイドバーのメモの 1 行。行をつかんでドラッグすると、ほかの場所（別の階層・別のセクション）へ動かせる（dnd-kit。SidebarTree）
 * キーボードでも、メモ（リンク）にフォーカスして Space で持ち上げ、↑↓ で動かし、Space で置ける（Enter はこれまでどおりメモを開く）
 * 持ち上げる役はリンクにする。行（li）にもフォーカスできると、1 行にフォーカスできる場所が 2 つになり、
 * リンクのほうにフォーカスがあるときに Space を押しても持ち上がらない（dnd-kit は持ち上げる役の要素のキーだけを見る）
 * 中のメモ（子）の行は、この行の中ではなく、すぐ下に 1 段ずらして並ぶ（サイドバー全体を 1 列にして、階層をまたいでドラッグできるようにするため）
 */
export default function MemoListItem({
	memo,
	depth,
	active,
	hasChildren,
	expanded,
	onToggle,
	onCreateChild,
	onMove,
	onDelete,
}: Props) {
	const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
		id: memo.id,
	});
	const title = titleOf(memo);
	const indent = depth * indentPerDepth;

	return (
		<li
			ref={setNodeRef}
			// ドラッグ中は、指の位置に合わせて行を上下に動かす（左右には動かさず、落とす先の深さの字下げで見せる）
			style={{ transform: CSS.Translate.toString(transform && { ...transform, x: 0 }), transition }}
			className={cn("rounded-md", isDragging && "relative z-10 bg-sidebar shadow-md")}
		>
			{/* group は行だけに付ける（li に付けると、中のメモにマウスを乗せたときに、親の行のボタンまで出てしまう） */}
			<div className="group relative">
				<Link
					ref={setActivatorNodeRef}
					href={`/memos/${memo.id}`}
					aria-current={active ? "page" : undefined}
					// ←→ で開閉するときに、どのメモかを見分ける
					data-memo-id={memo.id}
					// 並べ替えの操作の説明（Space で持ち上げる…）を、画面を読み上げるソフトに伝える
					// （dnd-kit の attributes にある role="button" などは、リンクの役割を上書きしてしまうので付けない）
					aria-describedby={attributes["aria-describedby"]}
					// ブラウザの標準のドラッグ（リンクをつかむとリンクごと動く）を止め、dnd-kit のドラッグだけにする
					draggable={false}
					{...listeners}
					// 左に開閉の ▶ の場所（20px）を空けておく（中にメモがなくても、アイコンの位置をそろえるため）
					style={{ paddingLeft: indent + 28 }}
					className={cn(
						"flex h-8 items-center gap-2 rounded-md pr-14 text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring",
						// 開いているメモは、白い札に色の付いた文字（サイドバーの色の地から浮かせる）
						active && "bg-background font-medium text-primary shadow-sm hover:bg-background",
						isDragging && "cursor-grabbing",
					)}
				>
					<FileTextIcon className={cn("size-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} />
					<span className={cn("truncate", !memo.title && "text-muted-foreground")}>{title}</span>
				</Link>

				{/* ボタンはリンクの外に置き、押してもメモを開かないようにする（リンクの中にボタンを入れるのは HTML の決まりでもできない） */}
				{hasChildren && (
					<button
						type="button"
						aria-label={`「${title}」の中のメモを${expanded ? "閉じる" : "開く"}`}
						aria-expanded={expanded}
						onClick={() => onToggle(memo)}
						style={{ left: indent + 6 }}
						className="absolute top-1.5 flex size-5 items-center justify-center rounded text-muted-foreground outline-none hover:bg-sidebar-border focus-visible:ring-2 focus-visible:ring-ring"
					>
						<ChevronRightIcon className={cn("size-3.5 transition-transform", expanded && "rotate-90")} />
					</button>
				)}

				{/* マウスを乗せた行・開いている行・キーボードでフォーカスした行に出す */}
				<div
					className={cn(
						"absolute right-1 top-1 flex opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 has-[[data-state=open]]:opacity-100",
						active && "opacity-100",
					)}
				>
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={`「${title}」のメニュー`}
								className="text-muted-foreground"
							>
								<MoreHorizontalIcon />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="start" className="w-44">
							<DropdownMenuItem onSelect={() => onMove(memo)}>
								<FolderInputIcon />
								移動
							</DropdownMenuItem>
							<DropdownMenuSeparator />
							<DropdownMenuItem variant="destructive" onSelect={() => onDelete(memo)}>
								<Trash2Icon />
								削除
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={`「${title}」の中にメモを作る`}
						onClick={() => onCreateChild(memo)}
						className="text-muted-foreground"
					>
						<PlusIcon />
					</Button>
				</div>
			</div>
		</li>
	);
}
