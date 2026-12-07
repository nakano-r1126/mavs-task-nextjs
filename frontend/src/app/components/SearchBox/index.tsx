"use client";
import type { KeyboardEvent, RefObject } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import type { SearchScope } from "@/app/lib/memoSearch";
import type { Section } from "@/app/types/Section";

// 範囲の選択肢の値（select の値は文字列なので、範囲と文字列を行き来させる）
const scopeValue = (scope: SearchScope) =>
	scope.kind === "all" ? "all" : scope.sectionId === null ? "memo" : String(scope.sectionId);

const scopeOf = (value: string): SearchScope =>
	value === "all" ? { kind: "all" } : { kind: "section", sectionId: value === "memo" ? null : Number(value) };

type Props = {
	query: string;
	onQueryChange: (query: string) => void;
	scope: SearchScope;
	onScopeChange: (scope: SearchScope) => void;
	sections: Section[];
	inputRef: RefObject<HTMLInputElement | null>;
	// ↓ で結果へ移る・Enter で 1 件目を開く・Esc で消す（サイドバーが決める）
	onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
};

/**
 * サイドバーの検索の欄：言葉を入れる欄と、範囲（すべて・「メモ」・各セクション）の切り替え
 * 言葉を入れると、サイドバーのメモの木の代わりに、結果が出る
 */
export default function SearchBox({ query, onQueryChange, scope, onScopeChange, sections, inputRef, onKeyDown }: Props) {
	return (
		<div className="grid gap-1.5" role="search">
			<div className="relative">
				<SearchIcon className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
				<input
					ref={inputRef}
					type="search"
					value={query}
					onChange={(event) => onQueryChange(event.target.value)}
					onKeyDown={onKeyDown}
					aria-label="メモを検索"
					placeholder="検索（⌘K）"
					className="h-8 w-full rounded-lg border border-sidebar-border bg-background pr-8 pl-8 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-search-cancel-button]:hidden"
				/>
				{query !== "" && (
					<button
						type="button"
						aria-label="検索の言葉を消す"
						onClick={() => {
							onQueryChange("");
							inputRef.current?.focus();
						}}
						className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-sidebar-accent"
					>
						<XIcon className="size-3.5" />
					</button>
				)}
			</div>
			<select
				aria-label="検索する範囲"
				value={scopeValue(scope)}
				onChange={(event) => onScopeChange(scopeOf(event.target.value))}
				className="h-7 w-full rounded-md border border-sidebar-border bg-background px-2 text-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<option value="all">すべてのメモから</option>
				<option value="memo">「メモ」の中から</option>
				{sections.map((section) => (
					<option key={section.id} value={section.id}>
						「{section.name}」の中から
					</option>
				))}
			</select>
		</div>
	);
}
