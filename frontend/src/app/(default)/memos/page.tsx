"use client";
import { NotebookPenIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCreateMemo } from "@/app/hooks/useCreateMemo";

// メモを選んでいないとき（/memos）に、エディターの場所に出す
export default function Memos() {
	const { create, creating } = useCreateMemo();

	return (
		<div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
			<span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
				<NotebookPenIcon className="size-8" />
			</span>
			<div className="grid gap-1">
				<p className="font-semibold">メモを開いていません</p>
				<p className="text-sm text-muted-foreground">左の一覧から選ぶか、新しいメモを作りましょう</p>
			</div>
			<Button onClick={() => create()} disabled={creating}>
				<PlusIcon />
				新しいメモ
			</Button>
		</div>
	);
}
