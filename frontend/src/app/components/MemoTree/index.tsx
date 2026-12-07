"use client";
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
import { cn } from "@/lib/utils";
import MemoListItem from "@/app/components/MemoListItem";
import { childrenOf } from "@/app/lib/memoTree";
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

// 木のどの階層でも同じものを使うので、まとめて渡す
export type MemoTreeShared = {
	memos: Article[];
	currentId: number;
	expanded: Set<number>;
	onToggle: (memo: Article) => void;
	onCreateChild: (memo: Article) => void;
	onMove: (memo: Article) => void;
	onDelete: (memo: Article) => void;
	reorderMemos: (parentId: number | null, sectionId: number | null, ids: number[]) => void;
	// キーボードで持ち上げている最中か（Space を押したまま運ぶため。useHoldSpaceToDrop）
	setKeyboardDragging: (value: boolean) => void;
};

type Props = {
	// この一覧の親（null なら、セクションの一番上の階層）
	parentId: number | null;
	// 一番上の階層のときの、セクション（null は「メモ」）。中のメモの一覧では使わない
	sectionId?: number | null;
	// 階層の深さ（一番上が 0）
	depth: number;
	shared: MemoTreeShared;
};

/**
 * ある親の中のメモの一覧。開いているメモの中に、もう一度この部品を入れて、木の形にする
 * ドラッグでの並べ替えは、同じ階層の中だけ（階層ごとに DndContext を分ける。一番上の階層はセクションごとに分ける。
 * 別の階層・別のセクションへは「移動」のメニューで動かす）
 */
export default function MemoTree({ parentId, sectionId = null, depth, shared }: Props) {
	const { memos, currentId, expanded, setKeyboardDragging, reorderMemos } = shared;
	const items = childrenOf(memos, parentId, sectionId);

	const sensors = useSensors(
		// 5px 動かしてから、ドラッグを始める（ただのクリックでは、これまでどおりメモを開く）
		useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
			// 持ち上げるのは Space だけ（初期設定では Enter でも持ち上がるが、リンクの Enter は「メモを開く」のまま残す）
			keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
		}),
	);

	if (items.length === 0) return null;

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		setKeyboardDragging(false);
		if (!over || active.id === over.id) return;
		const from = items.findIndex((memo) => memo.id === active.id);
		const to = items.findIndex((memo) => memo.id === over.id);
		reorderMemos(
			parentId,
			sectionId,
			arrayMove(items, from, to).map((memo) => memo.id),
		);
	};

	return (
		<DndContext
			// サーバーで作った HTML と、ブラウザでの表示の id をそろえる（ないと読み込み時に警告が出る）。階層・セクションごとに別の id にする
			id={parentId !== null ? `memo-list-${parentId}` : `memo-list-section-${sectionId ?? "memo"}`}
			sensors={sensors}
			collisionDetection={closestCenter}
			// 上下にだけ、その階層の一覧の中でだけ動かせる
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
			<SortableContext items={items.map((memo) => memo.id)} strategy={verticalListSortingStrategy}>
				<ul className={cn("space-y-0.5", depth > 0 && "mt-0.5")}>
					{items.map((memo) => {
						const hasChildren = memos.some((item) => item.parentId === memo.id);
						const isExpanded = hasChildren && expanded.has(memo.id);
						return (
							<MemoListItem
								key={memo.id}
								memo={memo}
								depth={depth}
								active={memo.id === currentId}
								hasChildren={hasChildren}
								expanded={isExpanded}
								onToggle={shared.onToggle}
								onCreateChild={shared.onCreateChild}
								onMove={shared.onMove}
								onDelete={shared.onDelete}
							>
								{isExpanded && <MemoTree parentId={memo.id} depth={depth + 1} shared={shared} />}
							</MemoListItem>
						);
					})}
				</ul>
			</SortableContext>
		</DndContext>
	);
}
