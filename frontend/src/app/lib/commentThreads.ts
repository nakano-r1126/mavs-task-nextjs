/**
 * 本文の中の、選択箇所へのコメントの印（文字の書式 commentThread）を扱う
 * 本文には、コメントのまとまりの ID（threadId）だけを書く。コメントの中身は API（comments テーブル）にある
 */

// 文字の書式の名前（本文の JSON の styles に、この名前で threadId が入る）
export const COMMENT_THREAD_STYLE = "commentThread";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

// 文の中身（文字・リンク・ページへのリンク）から、印の付いた threadId を集める
const collectFromInline = (items: unknown, ids: Set<string>) => {
	if (!Array.isArray(items)) return;
	for (const item of items) {
		if (!isRecord(item)) continue;
		const styles = item.styles;
		if (isRecord(styles) && typeof styles[COMMENT_THREAD_STYLE] === "string") ids.add(styles[COMMENT_THREAD_STYLE]);
		// リンクの中の文字
		collectFromInline(item.content, ids);
	}
};

// ブロックの中身：文の中身の配列か、表（行 → セル → 文の中身）
const collectFromBlockContent = (content: unknown, ids: Set<string>) => {
	if (Array.isArray(content)) {
		collectFromInline(content, ids);
		return;
	}
	if (!isRecord(content) || !Array.isArray(content.rows)) return;
	for (const row of content.rows) {
		if (!isRecord(row) || !Array.isArray(row.cells)) continue;
		for (const cell of row.cells) collectFromInline(isRecord(cell) && "content" in cell ? cell.content : cell, ids);
	}
};

/**
 * 本文に印が残っている threadId をすべて集める（中のブロックもたどる）
 * 印のない threadId のコメントは、本文からその箇所が消えたもの（本文の下に「本文から消えた箇所へのコメント」として出す）
 */
export const threadIdsOf = (blocks: unknown): Set<string> => {
	const ids = new Set<string>();
	const walk = (items: unknown) => {
		if (!Array.isArray(items)) return;
		for (const block of items) {
			if (!isRecord(block)) continue;
			collectFromBlockContent(block.content, ids);
			walk(block.children);
		}
	};
	walk(blocks);
	return ids;
};
