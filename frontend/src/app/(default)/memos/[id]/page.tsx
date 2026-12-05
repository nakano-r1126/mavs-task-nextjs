"use client";
import Link from "next/link";
import { FileQuestionIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import MemoEditor from "@/app/components/MemoEditor";
import { useMemos } from "@/app/contexts/memos";

// メモを開いたとき（/memos/[id]）。一覧に本文も入っているので、取り直さずにそこから探す
export default function MemoPage({ params }: { params: { id: string } }) {
	const { memos, loadError } = useMemos();

	if (loadError) return <p className="p-8 text-sm text-destructive">{loadError}</p>;
	if (memos === undefined) return <p className="p-8 text-sm text-muted-foreground">読み込み中…</p>;

	// 一覧は自分のメモだけなので、見つからなければ「自分のメモでない・存在しない・id が数値でない」のどれか
	// どれも同じ表示にする（他人のメモがあるかどうかは分からないようにしている）
	const memo = memos.find((item) => item.id === Number(params.id));
	if (!memo) {
		return (
			<div className="flex h-full flex-col items-center justify-center gap-4 text-center">
				<FileQuestionIcon className="size-10 text-muted-foreground/60" />
				<p className="text-sm text-muted-foreground">メモが見つかりません</p>
				<Button variant="outline" asChild>
					<Link href="/memos">メモの画面に戻る</Link>
				</Button>
			</div>
		);
	}

	// key を変えて作り直し、前のメモの入力や保存の状態が残らないようにする
	return <MemoEditor key={memo.id} memo={memo} />;
}
