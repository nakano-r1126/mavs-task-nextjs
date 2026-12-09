import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useApi } from "@/app/hooks/useApi";
import type { Comment, ListCommentsResponse } from "@/app/types/Comment";

export type MemoComments = {
	// 読み込み中は undefined
	comments: Comment[] | undefined;
	// 作ったコメントを返す（失敗したら undefined。通知は出す）
	add: (body: string, threadId?: string | null) => Promise<Comment | undefined>;
	update: (commentId: number, body: string) => Promise<boolean>;
	remove: (commentId: number) => Promise<boolean>;
};

/**
 * 開いているメモのコメントを読み、書き足し・書き直し・削除する
 * 「このメモへのコメント」（本文の下）と「選択箇所へのコメント」（吹き出し）で、同じ一覧を共有する（どちらも同じ API で、threadId で分かれるだけ）
 */
export const useMemoComments = (memoId: number): MemoComments => {
	const api = useApi();
	const [comments, setComments] = useState<Comment[] | undefined>(undefined);

	// 失敗したことを知らせる。401 は知らせない（ログインが切れたので、サインイン画面へ移る。ほかの API と同じ扱い）
	const notifyFailure = (response: Response, message: string) => {
		if (response.status !== 401) toast.error(message);
	};

	useEffect(() => {
		let cancelled = false;
		void (async () => {
			const response = await api(`/articles/${memoId}/comments`);
			if (cancelled) return;
			if (!response.ok) {
				notifyFailure(response, "コメントを読み込めませんでした");
				return;
			}
			const data: ListCommentsResponse = await response.json();
			if (!cancelled) setComments(data.items);
		})();
		return () => {
			cancelled = true;
		};
	}, [api, memoId]);

	const add = useCallback(
		async (body: string, threadId: string | null = null) => {
			const response = await api(`/articles/${memoId}/comments`, {
				method: "POST",
				body: JSON.stringify({ body, threadId }),
			});
			if (!response.ok) {
				notifyFailure(response, "コメントを書き込めませんでした");
				return undefined;
			}
			const created: Comment = await response.json();
			setComments((current) => [...(current ?? []), created]);
			return created;
		},
		[api, memoId],
	);

	const update = useCallback(
		async (commentId: number, body: string) => {
			const response = await api(`/articles/${memoId}/comments/${commentId}`, {
				method: "PUT",
				body: JSON.stringify({ body }),
			});
			if (!response.ok) {
				notifyFailure(response, "コメントを書き直せませんでした");
				return false;
			}
			const saved: Comment = await response.json();
			setComments((current) => current?.map((comment) => (comment.id === commentId ? saved : comment)));
			return true;
		},
		[api, memoId],
	);

	const remove = useCallback(
		async (commentId: number) => {
			const response = await api(`/articles/${memoId}/comments/${commentId}`, { method: "DELETE" });
			if (!response.ok) {
				notifyFailure(response, "コメントを削除できませんでした");
				return false;
			}
			setComments((current) => current?.filter((comment) => comment.id !== commentId));
			return true;
		},
		[api, memoId],
	);

	return { comments, add, update, remove };
};
