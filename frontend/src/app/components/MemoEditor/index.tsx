"use client";
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CheckIcon, CircleAlertIcon, LoaderCircleIcon } from "lucide-react";
import { useApi } from "@/app/hooks/useApi";
import { type SaveStatus, useAutoSave } from "@/app/hooks/useAutoSave";
import { formatDateTime } from "@/app/lib/format";
import type { Article, ArticleInput } from "@/app/types/Article";
import { useMemos } from "@/app/contexts/memos";

// 本文のブロックエディターは、ブラウザでしか動かないので、サーバーでは描かない
const MemoContentEditor = dynamic(() => import("@/app/components/MemoContentEditor"), { ssr: false });

// 右上に出す、保存の状態
const SaveIndicator = ({ status, updatedAt }: { status: SaveStatus; updatedAt: string }) => {
	if (status === "saving") {
		return (
			<span className="flex items-center gap-1.5">
				<LoaderCircleIcon className="size-3.5 animate-spin" />
				保存中…
			</span>
		);
	}
	if (status === "error") {
		return (
			<span className="flex items-center gap-1.5 text-destructive">
				<CircleAlertIcon className="size-3.5" />
				保存できませんでした
			</span>
		);
	}
	if (status === "saved") {
		return (
			<span className="flex items-center gap-1.5">
				<CheckIcon className="size-3.5" />
				保存しました
			</span>
		);
	}
	return <span>{formatDateTime(updatedAt)} 更新</span>;
};

/**
 * メモのエディター。タイトルと本文を書くと、入力が止まってから自動で保存する（保存ボタンはない）
 * メモを切り替えると、親が key を変えて作り直す（前のメモの入力が残らないように）
 */
export default function MemoEditor({ memo }: { memo: Article }) {
	const api = useApi();
	const { updateMemo } = useMemos();
	const [title, setTitle] = useState(memo.title);
	const [content, setContent] = useState(memo.content);
	const [updatedAt, setUpdatedAt] = useState(memo.updatedAt);
	// 本文のエディターにフォーカスする関数（エディターが読み込まれると入る）
	const focusContent = useRef<(() => void) | null>(null);

	// タイトルと本文をまとめて置き換える（PUT）。返ってきた更新日時を一覧にも反映する
	const { status, schedule } = useAutoSave(async (input: ArticleInput) => {
		const response = await api(`/articles/${memo.id}`, {
			method: "PUT",
			body: JSON.stringify(input),
		});
		if (!response.ok) return false;
		const saved: Article = await response.json();
		setUpdatedAt(saved.updatedAt);
		return true;
	});

	// 入力のたびに、サイドバーのタイトルをすぐ変え、保存を予約する
	const change = (next: ArticleInput) => {
		setTitle(next.title);
		setContent(next.content);
		updateMemo({ ...memo, ...next, updatedAt });
		schedule(next);
	};

	return (
		<div className="flex min-h-full flex-col">
			<div className="sticky top-0 flex h-12 items-center justify-end bg-background/90 px-6 text-xs text-muted-foreground backdrop-blur">
				<SaveIndicator status={status} updatedAt={updatedAt} />
			</div>

			<div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 pt-8 sm:px-12">
				{/* DB の列が 255 文字までなので、それ以上は打てないようにする（API でも同じルールで確かめる） */}
				<input
					aria-label="タイトル"
					value={title}
					maxLength={255}
					placeholder="無題"
					// 新しく作ったメモ（タイトルが空）は、すぐにタイトルを書けるようにする
					autoFocus={memo.title === ""}
					onChange={(event) => change({ title: event.target.value, content })}
					onKeyDown={(event) => {
						// Enter で本文へ移る（Notion と同じ）
						if (event.key === "Enter" && !event.nativeEvent.isComposing) {
							event.preventDefault();
							focusContent.current?.();
						}
					}}
					className="w-full bg-transparent text-4xl font-bold tracking-tight outline-none placeholder:text-muted-foreground/50"
				/>
				{/* 本文はブロックで書く（見出し・箇条書き・チェックリストなど）。保存はマークダウンの文字列 */}
				<div className="-mx-[54px] mt-6 flex flex-1 flex-col">
					<MemoContentEditor
						markdown={memo.content}
						onChange={(next) => change({ title, content: next })}
						focusRef={focusContent}
					/>
				</div>
			</div>
		</div>
	);
}
