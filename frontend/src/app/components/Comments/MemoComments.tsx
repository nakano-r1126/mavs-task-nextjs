"use client";
import { MessageSquareIcon } from "lucide-react";
import type { MemoComments as MemoCommentsState } from "@/app/hooks/useMemoComments";
import CommentForm from "./CommentForm";
import CommentItem from "./CommentItem";

type Props = {
	comments: MemoCommentsState;
	// 本文に印が残っている threadId（選択箇所へのコメントのうち、箇所が本文から消えたものを見分けるため）
	threadIdsInContent: Set<string>;
};

/**
 * 本文の下に出す、このメモへのコメント（ブログのコメント欄のように、書いた順に並べる）
 * 選択箇所へのコメントは本文の吹き出しに出すが、その箇所の文字を本文から消したものは、見失わないようにここに出す
 */
export default function MemoComments({ comments, threadIdsInContent }: Props) {
	const { comments: items, add, update, remove } = comments;
	const memoComments = items?.filter((comment) => comment.threadId === null) ?? [];
	const orphans = items?.filter((comment) => comment.threadId !== null && !threadIdsInContent.has(comment.threadId)) ?? [];

	return (
		<section aria-labelledby="memo-comments-heading" className="mt-8 border-t border-border/60 pt-6 pb-16">
			<h2 id="memo-comments-heading" className="flex items-center gap-2 text-sm font-semibold">
				<MessageSquareIcon className="size-4 text-muted-foreground" />
				このメモへのコメント
				{items && <span className="font-normal text-muted-foreground">{memoComments.length} 件</span>}
			</h2>

			{items === undefined ? (
				<p className="mt-4 text-sm text-muted-foreground">読み込み中…</p>
			) : (
				<>
					{memoComments.length > 0 && (
						<div className="mt-4 flex flex-col gap-4">
							{memoComments.map((comment) => (
								<CommentItem key={comment.id} comment={comment} onUpdate={update} onRemove={remove} />
							))}
						</div>
					)}
					<CommentForm
						className="mt-4"
						placeholder="このメモにコメントする（⌘＋Enter で送信）"
						submitLabel="コメントする"
						onSubmit={async (body) => (await add(body)) !== undefined}
					/>
					{orphans.length > 0 && (
						<div className="mt-8">
							<h3 className="text-xs font-semibold text-muted-foreground">本文から消えた箇所へのコメント</h3>
							<div className="mt-3 flex flex-col gap-4">
								{orphans.map((comment) => (
									<CommentItem key={comment.id} comment={comment} onUpdate={update} onRemove={remove} />
								))}
							</div>
						</div>
					)}
				</>
			)}
		</section>
	);
}
