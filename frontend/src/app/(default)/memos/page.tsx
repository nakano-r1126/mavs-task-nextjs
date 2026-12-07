"use client";
import { NotebookPenIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCreateMemo } from "@/app/hooks/useCreateMemo";

// メモを選んでいないとき（/memos）に、エディターの場所に出す
export default function Memos() {
	const { create, creating } = useCreateMemo();

	return (
		<div className="flex h-full flex-col items-center justify-center gap-4 text-center">
			<NotebookPenIcon className="size-10 text-muted-foreground/60" />
			<p className="text-sm text-muted-foreground">メモを選ぶか、新しいメモを作りましょう</p>
			<Button onClick={() => create()} disabled={creating}>
				<PlusIcon />
				新しいメモ
			</Button>
		</div>
	);
}
