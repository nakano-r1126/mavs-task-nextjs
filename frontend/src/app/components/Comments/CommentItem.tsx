"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useLoginData } from "@/app/hooks/useLoginData";
import { formatDateTime } from "@/app/lib/format";
import type { Comment } from "@/app/types/Comment";
import CommentForm from "./CommentForm";

type Props = {
	comment: Comment;
	onUpdate: (commentId: number, body: string) => Promise<boolean>;
	onRemove: (commentId: number) => Promise<boolean>;
};

/**
 * コメント 1 件。書いた人のユーザー名・日時・本文を出す
 * 自分のコメントだけ、書き直し・削除ができる（今は自分のメモにしかコメントできないので、全部自分のものだが、共有を足しても同じ見た目で使えるようにする）
 */
export default function CommentItem({ comment, onUpdate, onRemove }: Props) {
	const { loginData } = useLoginData();
	const isMine = loginData?.id === comment.author.id;
	const [mode, setMode] = useState<"view" | "edit" | "confirmDelete">("view");
	const edited = comment.updatedAt !== comment.createdAt;

	return (
		<article aria-label={`${comment.author.name} のコメント`} className="group relative flex gap-3">
			{/* ユーザー名の頭文字の丸（サイドバーのユーザーのメニューと同じ見た目） */}
			<div
				aria-hidden="true"
				className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
			>
				{comment.author.name.slice(0, 1).toUpperCase()}
			</div>
			<div className="min-w-0 flex-1">
				<div className="flex items-baseline gap-2 text-xs">
					<span className="truncate font-semibold text-foreground">{comment.author.name}</span>
					<time dateTime={comment.createdAt} className="whitespace-nowrap text-muted-foreground">
						{formatDateTime(comment.createdAt)}
						{edited && "（編集済み）"}
					</time>
					{/* 編集・削除は右上に重ねて出す（ふだんは場所を取らない。狭い吹き出しでも、名前と日時の幅を減らさないため） */}
					{isMine && mode === "view" && (
						<span className="absolute top-0 right-0 flex gap-1 rounded-md bg-popover opacity-0 shadow-sm transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
							<Button variant="ghost" size="xs" onClick={() => setMode("edit")}>
								編集
							</Button>
							<Button variant="ghost" size="xs" onClick={() => setMode("confirmDelete")}>
								削除
							</Button>
						</span>
					)}
				</div>
				{mode === "edit" ? (
					<CommentForm
						className="mt-1"
						initialBody={comment.body}
						autoFocus
						placeholder="コメントを書き直す"
						submitLabel="保存"
						onCancel={() => setMode("view")}
						onSubmit={async (body) => {
							const ok = await onUpdate(comment.id, body);
							if (ok) setMode("view");
							return ok;
						}}
					/>
				) : (
					<p className="mt-0.5 text-sm break-words whitespace-pre-wrap">{comment.body}</p>
				)}
				{mode === "confirmDelete" && (
					<div role="alert" className="mt-1 flex items-center gap-2 text-xs">
						<span className="text-muted-foreground">このコメントを削除しますか？</span>
						<Button variant="destructive" size="xs" onClick={() => void onRemove(comment.id)}>
							削除する
						</Button>
						<Button variant="ghost" size="xs" onClick={() => setMode("view")}>
							やめる
						</Button>
					</div>
				)}
			</div>
		</article>
	);
}
