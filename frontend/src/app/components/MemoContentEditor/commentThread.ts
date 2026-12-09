import { createStyleSpec } from "@blocknote/core";
import { COMMENT_THREAD_STYLE } from "@/app/lib/commentThreads";

/**
 * 選択箇所へのコメントの印（文字の書式）。値はコメントのまとまりの ID（threadId）
 * 太字や文字の色と同じ「文字の書式」にしたので、本文の JSON（JSONB）にそのまま残る
 * （BlockNote 標準のコメント機能の印は、保存用の JSON に入らない（同時編集で本文を丸ごと保存する前提の作り）ため、使わない）
 * 押したときの吹き出しは、本文のエディターが data-thread-id を見て開く
 */
export const commentThreadStyleSpec = createStyleSpec(
	{ type: COMMENT_THREAD_STYLE, propSchema: "string" },
	{
		render: (threadId) => {
			const span = document.createElement("span");
			span.dataset.threadId = threadId;
			span.className =
				"cursor-pointer rounded-sm border-b-2 border-amber-400 bg-amber-100/70 transition-colors hover:bg-amber-200/80";
			return { dom: span, contentDOM: span };
		},
	},
);
