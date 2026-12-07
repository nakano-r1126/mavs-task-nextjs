"use client";
import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { FileTextIcon, Trash2Icon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { titleOf } from "@/app/lib/format";
import type { Article } from "@/app/types/Article";

type Props = {
	memo: Article;
	// 開いているメモか
	active: boolean;
	// 削除ボタンを押したとき
	onDelete: (memo: Article) => void;
};

/**
 * サイドバーのメモの 1 行。行をつかんでドラッグすると並べ替えられる（dnd-kit）
 * キーボードでも、メモ（リンク）にフォーカスして Space で持ち上げ、↑↓ で動かし、Space で置ける（Enter はこれまでどおりメモを開く）
 * 持ち上げる役はリンクにする。行（li）にもフォーカスできると、1 行にフォーカスできる場所が 2 つになり、
 * リンクのほうにフォーカスがあるときに Space を押しても持ち上がらない（dnd-kit は持ち上げる役の要素のキーだけを見る）
 */
export default function MemoListItem({ memo, active, onDelete }: Props) {
	const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
		id: memo.id,
	});

	return (
		<li
			ref={setNodeRef}
			// ドラッグ中は、指の位置に合わせて行を動かす
			style={{ transform: CSS.Translate.toString(transform), transition }}
			className={cn("group relative rounded-md", isDragging && "z-10 bg-sidebar shadow-md")}
		>
			<Link
				ref={setActivatorNodeRef}
				href={`/memos/${memo.id}`}
				aria-current={active ? "page" : undefined}
				// 並べ替えの操作の説明（Space で持ち上げる…）を、画面を読み上げるソフトに伝える
				// （dnd-kit の attributes にある role="button" などは、リンクの役割を上書きしてしまうので付けない）
				aria-describedby={attributes["aria-describedby"]}
				// ブラウザの標準のドラッグ（リンクをつかむとリンクごと動く）を止め、dnd-kit のドラッグだけにする
				draggable={false}
				{...listeners}
				className={cn(
					"flex h-8 items-center gap-2 rounded-md pl-2 pr-8 text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring",
					active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
					isDragging && "cursor-grabbing",
				)}
			>
				<FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
				<span className={cn("truncate", !memo.title && "text-muted-foreground")}>{titleOf(memo)}</span>
			</Link>
			{/* 削除ボタンはリンクの外に置き、押してもメモを開かないようにする。マウスを乗せた行と、開いている行に出す */}
			<Button
				variant="ghost"
				size="icon-xs"
				aria-label={`「${titleOf(memo)}」を削除`}
				onClick={() => onDelete(memo)}
				className={cn(
					"absolute right-1 top-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100",
					active && "opacity-100",
				)}
			>
				<Trash2Icon />
			</Button>
		</li>
	);
}
