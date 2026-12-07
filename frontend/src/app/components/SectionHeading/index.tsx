"use client";
import { ArrowDownIcon, ArrowUpIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Props = {
	name: string;
	// 「＋」：このセクションの一番上にメモを作る
	onCreateMemo: () => void;
	// 「…」のメニュー。「メモ」（決まった置き場所）には出さないので、渡さない
	menu?: {
		onRename: () => void;
		// 一番上・一番下のときは undefined（押せなくする）
		onMoveUp?: () => void;
		onMoveDown?: () => void;
		onDelete: () => void;
	};
};

/**
 * サイドバーのセクションの見出し（色の点＋名前）。マウスを乗せる（キーボードでフォーカスする）と、「…」のメニューと「＋」が出る
 */
export default function SectionHeading({ name, onCreateMemo, menu }: Props) {
	return (
		<div className="group relative mt-2 flex h-7 items-center px-2">
			{/* 見出しの前に小さな色の点を付け、メモの行と見分けやすくする */}
			<h2 className="flex min-w-0 items-center gap-2 pr-14 text-xs font-semibold tracking-wide text-muted-foreground">
				<span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary/60" />
				<span className="truncate">{name}</span>
			</h2>
			<div className="absolute right-1 top-0.5 flex opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 has-[[data-state=open]]:opacity-100">
				{menu && (
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={`セクション「${name}」のメニュー`}
								className="text-muted-foreground"
							>
								<MoreHorizontalIcon />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="start" className="w-44">
							<DropdownMenuItem onSelect={menu.onRename}>
								<PencilIcon />
								名前を変更
							</DropdownMenuItem>
							<DropdownMenuItem disabled={!menu.onMoveUp} onSelect={menu.onMoveUp}>
								<ArrowUpIcon />
								上へ
							</DropdownMenuItem>
							<DropdownMenuItem disabled={!menu.onMoveDown} onSelect={menu.onMoveDown}>
								<ArrowDownIcon />
								下へ
							</DropdownMenuItem>
							<DropdownMenuSeparator />
							<DropdownMenuItem variant="destructive" onSelect={menu.onDelete}>
								<Trash2Icon />
								削除
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				)}
				<Button
					variant="ghost"
					size="icon-xs"
					aria-label={`「${name}」にメモを作る`}
					onClick={onCreateMemo}
					className="text-muted-foreground"
				>
					<PlusIcon />
				</Button>
			</div>
		</div>
	);
}
