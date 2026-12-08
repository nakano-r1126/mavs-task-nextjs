"use client";
import type { KeyboardEvent, RefObject } from "react";
import Link from "next/link";
import { FileTextIcon } from "lucide-react";
import { cn } from "cn";
import type { SearchResult, Segment } from "@/app/lib/memoSearch";

// 当たったところに色を付けて表示する
// 色は蛍光ペンの黄色（アプリの色（ティール）と背景に近い色だと、当たったところが見分けにくいため）
const Highlighted = ({ segments }: { segments: Segment[] }) =>
	segments.map((segment, index) =>
		segment.hit ? (
			<mark key={index} className="rounded-sm bg-yellow-200 px-px font-medium text-foreground">
				{segment.text}
			</mark>
		) : (
			<span key={index}>{segment.text}</span>
		),
	);

type Props = {
	results: SearchResult[];
	// 開いているメモ（その行に色を付ける）
	currentId: number;
	listRef: RefObject<HTMLUListElement | null>;
	// 一番上の結果で ↑ を押したら、検索の欄へ戻る
	onLeaveTop: () => void;
};

/**
 * サイドバーの検索の結果（メモの木の代わりに出す）
 * 1 行に、タイトル・どこにあるか・本文の当たったところの前後を出す。押すとメモを開き、結果はそのまま残る（次々に見比べられるように）
 * ↑↓ で結果の間を移り、Enter で開く（行はリンクなので、Enter はブラウザがそのまま扱う）
 */
export default function SearchResults({ results, currentId, listRef, onLeaveTop }: Props) {
	const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
		if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
		const links = [...(listRef.current?.querySelectorAll<HTMLAnchorElement>("a") ?? [])];
		const current = links.findIndex((link) => link === document.activeElement);
		if (current === -1) return;
		event.preventDefault();
		if (event.key === "ArrowUp" && current === 0) onLeaveTop();
		else links[Math.min(links.length - 1, Math.max(0, current + (event.key === "ArrowDown" ? 1 : -1)))]?.focus();
	};

	return (
		<div className="pt-1">
			{/* 件数は、変わるたびに画面を読み上げるソフトにも伝える */}
			<p className="px-2 pb-1 text-xs text-muted-foreground" aria-live="polite">
				{results.length > 0 ? `${results.length} 件` : "見つかりませんでした"}
			</p>
			<ul ref={listRef} onKeyDown={handleKeyDown} className="grid gap-0.5" aria-label="検索の結果">
				{results.map((result) => {
					const active = result.memo.id === currentId;
					return (
						<li key={result.memo.id}>
							<Link
								href={`/memos/${result.memo.id}`}
								aria-current={active ? "page" : undefined}
								className={cn(
									"grid gap-0.5 rounded-md px-2 py-1.5 text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring",
									active && "bg-background shadow-sm hover:bg-background",
								)}
							>
								<span className="flex min-w-0 items-center gap-2">
									<FileTextIcon className={cn("size-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} />
									<span className={cn("truncate", active && "font-medium text-primary", !result.memo.title && "text-muted-foreground")}>
										<Highlighted segments={result.title} />
									</span>
									{result.count > 1 && (
										<span className="ml-auto shrink-0 text-xs text-muted-foreground">{result.count} か所</span>
									)}
								</span>
								<span className="truncate pl-6 text-xs text-muted-foreground">{result.path}</span>
								{result.snippet && (
									<span className="line-clamp-2 pl-6 text-xs break-all text-foreground/80">
										<Highlighted segments={result.snippet} />
									</span>
								)}
							</Link>
						</li>
					);
				})}
			</ul>
		</div>
	);
}
