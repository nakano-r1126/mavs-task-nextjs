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
 * サイドバーのセクションの見出し。マウスを乗せる（キーボードでフォーカスする）と、「…」のメニューと「＋」が出る
 */
export default function SectionHeading({ name, onCreateMemo, menu }: Props) {
	return (
		<div className="group relative flex h-7 items-center px-2 pt-2">
			<h2 className="truncate pr-14 text-xs font-medium text-muted-foreground">{name}</h2>
			<div className="absolute right-1 top-1.5 flex opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 has-[[data-state=open]]:opacity-100">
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
