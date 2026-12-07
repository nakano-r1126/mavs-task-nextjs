"use client";
import { useRef } from "react";
import {
	ArrowDownIcon,
	ArrowUpIcon,
	MoreHorizontalIcon,
	PencilIcon,
	PlusIcon,
	SearchIcon,
	Trash2Icon,
} from "lucide-react";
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
	// 「…」→「このセクション内を検索」：範囲をこのセクションにして、検索の欄へ移る
	onSearch: () => void;
	// 「…」のメニューの、名前の変更・並べ替え・削除。「メモ」（決まった置き場所）にはないので、渡さない（検索だけが出る）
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
export default function SectionHeading({ name, onCreateMemo, onSearch, menu }: Props) {
	// 「このセクション内を検索」を選んだか。選んだときは、メニューを閉じたあとに「…」のボタンへフォーカスを戻さず、検索の欄へ移す
	const searchRequested = useRef(false);

	return (
		<div className="group relative mt-2 flex h-7 items-center px-2">
			{/* 見出しの前に小さな色の点を付け、メモの行と見分けやすくする */}
			<h2 className="flex min-w-0 items-center gap-2 pr-14 text-xs font-semibold tracking-wide text-muted-foreground">
				<span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary/60" />
				<span className="truncate">{name}</span>
			</h2>
			<div className="absolute right-1 top-0.5 flex opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 has-[[data-state=open]]:opacity-100">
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
					<DropdownMenuContent
						align="start"
						className="w-52"
						onCloseAutoFocus={(event) => {
							if (!searchRequested.current) return;
							// 閉じたあとに「…」のボタンへフォーカスが戻ると、検索の欄から外れてしまうので、戻さずに検索の欄へ移す
							searchRequested.current = false;
							event.preventDefault();
							onSearch();
						}}
					>
						<DropdownMenuItem onSelect={() => (searchRequested.current = true)}>
							<SearchIcon />
							このセクション内を検索
						</DropdownMenuItem>
						{menu && (
							<>
								<DropdownMenuSeparator />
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
							</>
						)}
					</DropdownMenuContent>
				</DropdownMenu>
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
