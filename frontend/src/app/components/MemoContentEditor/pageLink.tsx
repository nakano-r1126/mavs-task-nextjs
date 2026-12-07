"use client";
import Link from "next/link";
import { FileTextIcon } from "lucide-react";
import { createReactInlineContentSpec } from "@blocknote/react";
import { useMemos } from "@/app/contexts/memos";
import { titleOf } from "@/app/lib/format";

/**
 * 本文の中の、ほかのメモへのリンク（Notion の「ページへのリンク」）
 * 保存するのはリンク先のメモの ID だけ。表示するタイトルは、サイドバーと同じ一覧から毎回引く
 * （リンク先のタイトルを変えても、リンクの表示が古いまま残らないように）
 */
function PageLinkView({ memoId }: { memoId: number }) {
	const { memos } = useMemos();
	const memo = memos?.find((item) => item.id === memoId);

	// 一覧にない：消したメモ（他人のメモの ID を書いた場合も、ここに来る。中身は出さない）
	if (!memo) {
		return (
			<span className="inline-flex items-center gap-1 text-muted-foreground line-through" contentEditable={false}>
				<FileTextIcon className="size-4 shrink-0" />
				削除されたメモ
			</span>
		);
	}

	return (
		<Link
			href={`/memos/${memo.id}`}
			contentEditable={false}
			className="inline-flex items-center gap-1 rounded px-0.5 font-medium underline decoration-muted-foreground/40 underline-offset-4 hover:bg-accent"
		>
			<FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
			{titleOf(memo)}
		</Link>
	);
}

// エディターの部品として登録する（文字を中に持たない、1 文字として扱う部品）
export const pageLinkSpec = createReactInlineContentSpec(
	{
		type: "pageLink",
		propSchema: { memoId: { default: 0 } },
		content: "none",
	},
	{ render: ({ inlineContent }) => <PageLinkView memoId={inlineContent.props.memoId} /> },
);
