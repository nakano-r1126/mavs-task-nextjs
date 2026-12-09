"use client";
import { useRef } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
	ArrowDownIcon,
	ArrowUpIcon,
	MoreHorizontalIcon,
	PencilIcon,
	PlusIcon,
	SearchIcon,
	Trash2Icon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Props = {
	// ドラッグの範囲（SidebarTree）での、この見出しの id
	sortableId: string;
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
 * ユーザーが作ったセクションは、名前をつかんでドラッグすると並べ替えられる（キーボードでも、名前にフォーカスして Space で持ち上げ、↑↓ で動かし、Space で置く）
 * 「メモ」は決まった置き場所なので動かせない（menu がないもの）。どの見出しも、メモを落とす目印としてドラッグの範囲には入れる
 */
export default function SectionHeading({ sortableId, name, onCreateMemo, onSearch, menu }: Props) {
	// 「このセクション内を検索」を選んだか。選んだときは、メニューを閉じたあとに「…」のボタンへフォーカスを戻さず、検索の欄へ移す
	const searchRequested = useRef(false);
	const draggable = menu !== undefined;
	const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
		id: sortableId,
		disabled: !draggable,
	});

	const label = (
		<>
			<span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary/60" />
			<span className="truncate">{name}</span>
		</>
	);

	return (
		<div
			ref={setNodeRef}
			// ドラッグ中は、指の位置に合わせて上下に動かす
			style={{ transform: CSS.Translate.toString(transform && { ...transform, x: 0 }), transition }}
			className={cn(
				"group relative mt-2 flex h-7 items-center rounded-md px-2",
				isDragging && "z-10 bg-sidebar shadow-md",
			)}
		>
			{/* 見出しの前に小さな色の点を付け、メモの行と見分けやすくする */}
			<h2 className="flex min-w-0 flex-1 items-center pr-14 text-xs font-semibold tracking-wide text-muted-foreground">
				{draggable ? (
					// つかむ場所。見出し（h2）の役割は残したまま、中の名前をボタンにする（押しても何もしない。ドラッグと、キーボードで持ち上げるため）
					<button
						type="button"
						ref={setActivatorNodeRef}
						{...attributes}
						{...listeners}
						className={cn(
							"flex min-w-0 flex-1 cursor-grab items-center gap-2 rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
							isDragging && "cursor-grabbing",
						)}
					>
						{label}
					</button>
				) : (
					<span className="flex min-w-0 items-center gap-2">{label}</span>
				)}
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
