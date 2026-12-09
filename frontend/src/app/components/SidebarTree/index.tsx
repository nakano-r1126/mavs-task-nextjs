"use client";
import { useRef, useState } from "react";
import {
	DndContext,
	type DragEndEvent,
	type DragMoveEvent,
	type DragOverEvent,
	type DragStartEvent,
	KeyboardSensor,
	PointerSensor,
	type UniqueIdentifier,
	closestCenter,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import MemoListItem, { indentPerDepth } from "@/app/components/MemoListItem";
import SectionHeading from "@/app/components/SectionHeading";
import { ancestorsOf, childrenOf } from "@/app/lib/memoTree";
import {
	type MemoRow,
	type SectionRow,
	flattenSidebar,
	projectMemoDrop,
	projectSectionOrder,
	sectionRowId,
} from "@/app/lib/sidebarTree";
import type { Article } from "@/app/types/Article";
import type { Section } from "@/app/types/Section";

// 並べ替えの様子を、画面を読み上げるソフトに日本語で伝える（dnd-kit の初期値は英語）
const dndAccessibility = {
	screenReaderInstructions: {
		draggable: "Space キーで持ち上げ、上下の矢印キーで動かし、Space キーで置きます。Esc キーで取り消します",
	},
	announcements: {
		onDragStart: () => "持ち上げました",
		onDragOver: () => "動かしています",
		onDragEnd: () => "置きました",
		onDragCancel: () => "取り消しました",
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

// セクションの見出しに渡すもの（「メモ」は menu がない）
export type SectionHeadingActions = {
	onCreateMemo: () => void;
	onSearch: () => void;
	menu?: {
		onRename: () => void;
		onMoveUp?: () => void;
		onMoveDown?: () => void;
		onDelete: () => void;
	};
};

type Props = {
	memos: Article[];
	sections: Section[];
	currentId: number;
	expanded: Set<number>;
	expand: (ids: number[]) => void;
	onToggle: (memo: Article) => void;
	onCreateChild: (memo: Article) => void;
	onMove: (memo: Article) => void;
	onDelete: (memo: Article) => void;
	headingActions: (section: Section | undefined, index: number) => SectionHeadingActions;
	// 同じ親の中での並べ替え（メモの ID を上から順に）。PUT /articles/order
	reorderMemos: (parentId: number | null, sectionId: number | null, ids: number[]) => void;
	// メモを、別の親の中（null なら、そのセクションの一番上の階層）の index 番目へ動かして保存する。PUT /articles/:id/move
	moveMemo: (id: number, parentId: number | null, sectionId: number | null, index: number) => Promise<boolean>;
	reorderSections: (ids: number[]) => void;
	// キーボードで持ち上げている最中か（Space を押したまま運ぶため。useHoldSpaceToDrop）
	setKeyboardDragging: (value: boolean) => void;
};

/**
 * サイドバーのセクションとメモの木。全体を 1 つのドラッグの範囲（DndContext）にして、
 * メモは階層・セクションをまたいで、セクションの見出しはセクションどうしで、ドラッグで動かせる
 * - メモ：上下に動かして場所を選び、左右にずらして深さ（どのメモの中か）を選ぶ。落とす先の深さは、ドラッグ中の行の字下げで見せる
 * - セクション：見出しの名前をつかんで上下に動かす（動かしている間は、そのセクションのメモを隠す）
 * 計算は lib/sidebarTree.ts
 */
export default function SidebarTree({
	memos,
	sections,
	currentId,
	expanded,
	expand,
	onToggle,
	onCreateChild,
	onMove,
	onDelete,
	headingActions,
	reorderMemos,
	moveMemo,
	reorderSections,
	setKeyboardDragging,
}: Props) {
	// ドラッグしているもの（メモの id か、見出しの id）と、今の上下の位置・左右にずらした量
	const [activeId, setActiveId] = useState<UniqueIdentifier | undefined>(undefined);
	const [overId, setOverId] = useState<UniqueIdentifier | undefined>(undefined);
	const [offsetX, setOffsetX] = useState(0);
	// 最後に重なった行。離したときはこちらを使う（キーボードで ↑↓ のすぐあとに置くと、離したときの知らせ（DragEndEvent）の over が、動かす前の行のままのことがあるため）
	const latestOverId = useRef<UniqueIdentifier | undefined>(undefined);

	const sensors = useSensors(
		// 5px 動かしてから、ドラッグを始める（ただのクリックでは、これまでどおりメモを開く）
		useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
			// 持ち上げるのは Space だけ（初期設定では Enter でも持ち上がるが、リンクの Enter は「メモを開く」のまま残す）
			keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
		}),
	);

	const draggingMemo = typeof activeId === "number" ? activeId : undefined;
	const draggingSection = sections.find((section) => sectionRowId(section.id) === activeId);
	// ドラッグしているメモの中は、メモと一緒に動くので隠す。ドラッグしている見出しのセクションのメモも隠す（見出しだけを並べ替えやすく）
	const rows = flattenSidebar(memos, sections, expanded, { under: draggingMemo, section: draggingSection?.id });
	const drop =
		draggingMemo !== undefined && overId !== undefined
			? projectMemoDrop(rows, draggingMemo, overId, offsetX, indentPerDepth)
			: undefined;

	const reset = () => {
		setActiveId(undefined);
		setOverId(undefined);
		setOffsetX(0);
		setKeyboardDragging(false);
	};

	const handleDragStart = ({ active, activatorEvent }: DragStartEvent) => {
		setActiveId(active.id);
		setOverId(active.id);
		latestOverId.current = active.id;
		if (activatorEvent instanceof KeyboardEvent) {
			setKeyboardDragging(true);
			return;
		}
		// マウスや指で動かしたときだけ（キーボードでは、離したときのクリックが起きない）
		preventNextClick();
	};

	// 左右にずらした量（深さを決める）
	const handleDragMove = ({ delta }: DragMoveEvent) => {
		setOffsetX(delta.x);
	};

	// 重なっている行が変わったとき（上下の場所を決める）
	const handleDragOver = ({ over }: DragOverEvent) => {
		latestOverId.current = over?.id;
		setOverId(over?.id);
	};

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		const targetId = latestOverId.current ?? over?.id;
		reset();
		if (targetId === undefined) return;

		if (typeof active.id === "string") {
			const ids = projectSectionOrder(rows, active.id, targetId);
			if (ids && ids.join(",") !== sections.map((section) => section.id).join(",")) reorderSections(ids);
			return;
		}

		const memo = memos.find((item) => item.id === active.id);
		const target = projectMemoDrop(rows, active.id, targetId, offsetX, indentPerDepth);
		if (!memo || !target) return;
		// 元と同じ場所なら、何もしない
		const sameParent = memo.parentId === target.parentId && (target.parentId !== null || memo.sectionId === target.sectionId);
		const currentIndex = childrenOf(memos, memo.parentId, memo.sectionId).findIndex((item) => item.id === memo.id);
		if (sameParent && currentIndex === target.index) return;
		if (sameParent) {
			// 同じ親の中なら、並べ替えの API で保存する（ほかのタブで一覧が変わっていたら 409 で知らせる）
			const ids = childrenOf(memos, memo.parentId, memo.sectionId)
				.map((item) => item.id)
				.filter((id) => id !== memo.id);
			ids.splice(target.index, 0, memo.id);
			reorderMemos(target.parentId, target.sectionId, ids);
			return;
		}
		void moveMemo(memo.id, target.parentId, target.sectionId, target.index);
		// 動かした先が見えるように、新しい親（とその親…）を開く
		if (target.parentId !== null) expand([...ancestorsOf(memos, target.parentId).map((item) => item.id), target.parentId]);
	};

	// 1 つのセクション（見出しと、その中のメモの行）を描く。セクションごとに <section> にまとめる（読み上げで場所が分かるように）
	const groups: { heading: SectionRow; memoRows: MemoRow[] }[] = [];
	for (const row of rows) {
		if (row.kind === "section") groups.push({ heading: row, memoRows: [] });
		else groups.at(-1)?.memoRows.push(row);
	}

	return (
		<DndContext
			// サーバーで作った HTML と、ブラウザでの表示の id をそろえる（ないと読み込み時に警告が出る）
			id="sidebar-tree"
			sensors={sensors}
			collisionDetection={closestCenter}
			accessibility={dndAccessibility}
			onDragStart={handleDragStart}
			onDragMove={handleDragMove}
			onDragOver={handleDragOver}
			onDragEnd={handleDragEnd}
			onDragCancel={reset}
		>
			<SortableContext items={rows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
				{groups.map(({ heading, memoRows }) => {
					const index = sections.findIndex((section) => section.id === heading.sectionId);
					const section = sections[index];
					const isEmpty = !memos.some((memo) => memo.parentId === null && memo.sectionId === heading.sectionId);
					return (
						<section key={heading.id} aria-label={heading.name}>
							<SectionHeading sortableId={heading.id} name={heading.name} {...headingActions(section, index)} />
							{isEmpty && <p className="px-2 py-1 text-xs text-muted-foreground">メモがありません</p>}
							<ul className="space-y-0.5">
								{memoRows.map((row) => (
									<MemoListItem
										key={row.id}
										memo={row.memo}
										// ドラッグしているメモは、落とす先の深さで見せる
										depth={row.id === draggingMemo && drop ? drop.depth : row.depth}
										active={row.id === currentId}
										hasChildren={row.hasChildren}
										expanded={row.hasChildren && expanded.has(row.id)}
										onToggle={onToggle}
										onCreateChild={onCreateChild}
										onMove={onMove}
										onDelete={onDelete}
									/>
								))}
							</ul>
						</section>
					);
				})}
			</SortableContext>
		</DndContext>
	);
}
