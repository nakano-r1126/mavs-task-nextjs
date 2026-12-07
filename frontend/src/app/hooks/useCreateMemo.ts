import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { errorMessage, useMemos } from "@/app/contexts/memos";

/**
 * 「新しいメモ」ボタンの動き：メモを作って、すぐに開く
 * サイドバーと、メモを選んでいないときの画面の両方で使う。サイドバーのメモの「＋」では、親を渡してそのメモの中に作る
 * セクションの見出しの「＋」では、セクションを渡して、そのセクションの一番上に作る
 */
export const useCreateMemo = () => {
	const router = useRouter();
	const { createMemo } = useMemos();
	// 作っている間はボタンを押せなくする（二重に作らないため）
	const [creating, setCreating] = useState(false);

	const create = async (parentId: number | null = null, sectionId: number | null = null) => {
		setCreating(true);
		const memo = await createMemo(parentId, sectionId).catch(() => undefined);
		setCreating(false);
		if (!memo) {
			toast.error(errorMessage);
			return;
		}
		router.push(`/memos/${memo.id}`);
	};

	return { create, creating };
};
