"use client";
import { type ReactNode, useState } from "react";
import { FileTextIcon, LayersIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { titleOf } from "@/app/lib/format";
import { sectionIdsOf } from "@/app/contexts/memos";
import { ancestorsOf, descendantIdsOf, flattenTree } from "@/app/lib/memoTree";
import type { Article } from "@/app/types/Article";
import type { Section } from "@/app/types/Section";

// 移動先：親のメモ（null なら、セクションの一番上の階層）と、セクション（null は「メモ」。一番上の階層へ動かすときだけ使う）
export type MoveDestination = { parentId: number | null; sectionId: number | null };

type Props = {
	// 動かすメモ。undefined のときは閉じている
	memo: Article | undefined;
	memos: Article[];
	sections: Section[];
	onCancel: () => void;
	onConfirm: (memo: Article, destination: MoveDestination) => void;
};

// 選べる移動先の 1 行
const Choice = ({
	label,
	path,
	current,
	icon,
	onSelect,
}: {
	label: string;
	// 親・祖父母…のタイトル（同じタイトルのメモを見分けられるように）
	path?: string;
	// 今いる場所か（選んでも何も変わらないので押せなくする）
	current: boolean;
	icon: ReactNode;
	onSelect: () => void;
}) => (
	<li>
		<button
			type="button"
			disabled={current}
			onClick={onSelect}
			className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
		>
			{icon}
			<span className="min-w-0 flex-1">
				<span className="block truncate">{label}</span>
				{path && <span className="block truncate text-xs text-muted-foreground">{path}</span>}
			</span>
			{current && <span className="shrink-0 text-xs text-muted-foreground">今の場所</span>}
		</button>
	</li>
);

/**
 * 「移動」のダイアログ。動かす先（「メモ」かセクションの一番上の階層、または別のメモの中）を選ぶ
 * 自分自身と、自分の中のメモ（子・孫…）は選べない（親子が輪になってしまうため。API でも確かめる）
 */
export default function MoveMemoDialog({ memo, memos, sections, onCancel, onConfirm }: Props) {
	const [query, setQuery] = useState("");

	const keyword = query.trim().toLowerCase();
	// 一番上の階層の候補：「メモ」と各セクション（サイドバーと同じ順）。名前の一部で絞り込める
	const places = [{ id: null, name: "メモ" }, ...sections].filter((place) =>
		place.name.toLowerCase().includes(keyword),
	);
	// メモの候補：サイドバーと同じ順に並べ、自分自身と、自分の中のメモを除く。タイトルの一部で絞り込める
	const excluded = memo ? descendantIdsOf(memos, memo.id).add(memo.id) : new Set<number>();
	const candidates = flattenTree(memos, sectionIdsOf(sections)).filter(
		(item) => !excluded.has(item.id) && titleOf(item).toLowerCase().includes(keyword),
	);
	// 同じタイトルのメモを見分けられるように、セクションの名前と、親・祖父母…のタイトルを出す
	const sectionNameOf = (item: Article) => {
		const top = ancestorsOf(memos, item.id)[0] ?? item;
		return sections.find((section) => section.id === top.sectionId)?.name ?? "メモ";
	};

	return (
		<Dialog
			open={memo !== undefined}
			onOpenChange={(open) => {
				if (open) return;
				setQuery("");
				onCancel();
			}}
		>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>「{memo ? titleOf(memo) : ""}」を移動</DialogTitle>
					<DialogDescription>移動先を選んでください。中のメモも一緒に移動します。</DialogDescription>
				</DialogHeader>
				<Input
					aria-label="移動先を名前・タイトルで探す"
					placeholder="名前・タイトルで探す"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
				/>
				<ul className="-mx-1 max-h-72 space-y-0.5 overflow-y-auto px-1" aria-label="移動先">
					{memo &&
						places.map((place) => (
							<Choice
								key={place.id ?? "memo"}
								label={place.name}
								path="一番上の階層"
								current={memo.parentId === null && memo.sectionId === place.id}
								icon={<LayersIcon className="size-4 shrink-0 text-muted-foreground" />}
								onSelect={() => onConfirm(memo, { parentId: null, sectionId: place.id })}
							/>
						))}
					{memo &&
						candidates.map((item) => (
							<Choice
								key={item.id}
								label={titleOf(item)}
								path={[sectionNameOf(item), ...ancestorsOf(memos, item.id).map(titleOf)].join(" / ")}
								current={memo.parentId === item.id}
								icon={<FileTextIcon className="size-4 shrink-0 text-muted-foreground" />}
								onSelect={() => onConfirm(memo, { parentId: item.id, sectionId: null })}
							/>
						))}
					{keyword && places.length === 0 && candidates.length === 0 && (
						<li className="px-2 py-1.5 text-muted-foreground">見つかりません</li>
					)}
				</ul>
			</DialogContent>
		</Dialog>
	);
}
