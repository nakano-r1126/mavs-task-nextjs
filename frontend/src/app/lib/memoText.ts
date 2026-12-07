/**
 * メモの本文（ブロックの JSON）から、画面に見えている文字だけを取り出す（検索に使う）
 * JSON の文字列をそのまま探すと、"type" や "paragraph"、"textColor" のような、形を表すための言葉にも当たってしまうため
 * - 取り出すもの：段落・見出し・箇条書き・チェックリスト・表のセルなどの文字、リンクの文字、YouTube のカードの動画のタイトルとチャンネルの名前
 * - 捨てるもの：ブロックの種類、文字の色・太字などの設定、ブロックの ID
 * - ページへのリンク：保存しているのはリンク先のメモの ID だけなので、探すときにリンク先の今のタイトルに置き換える
 * 前の形（マークダウン）の本文や、JSON でない本文は、そのままの文字を使う
 */

// 取り出した文字のかたまり。ページへのリンクは、あとでタイトルに置き換えるので、ID のまま持つ
type TextPart = string | { memoId: number };

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

// 文の中身（インラインの部品の配列）から文字を取り出す
const inlineParts = (value: unknown): TextPart[] => {
	if (typeof value === "string") return [value];
	if (Array.isArray(value)) return value.flatMap(inlineParts);
	if (!isRecord(value)) return [];
	if (value.type === "text" && typeof value.text === "string") return [value.text];
	if (value.type === "pageLink" && isRecord(value.props) && typeof value.props.memoId === "number") {
		return [{ memoId: value.props.memoId }];
	}
	// 表：行ごとに改行、セルの間は空白でつなぐ（セルは、部品の配列か、content を持つ tableCell）
	if (value.type === "tableContent" && Array.isArray(value.rows)) {
		return value.rows.flatMap((row) => {
			const cells = isRecord(row) && Array.isArray(row.cells) ? row.cells : [];
			return [...cells.flatMap((cell) => [...inlineParts(isRecord(cell) ? cell.content : cell), " "]), "\n"];
		});
	}
	// リンクなど、中に文字の部品を持つもの
	return inlineParts(value.content);
};

// YouTube の動画のカード：保存してある動画のタイトルとチャンネルの名前（カードに見えている文字）
const youtubeParts = (block: Record<string, unknown>): TextPart[] => {
	if (block.type !== "youtube" || !isRecord(block.props)) return [];
	const { title, author } = block.props;
	return [typeof title === "string" ? title : "", " ", typeof author === "string" ? author : ""];
};

// ブロックの配列から文字を取り出す。ブロックごとに改行し、中のブロック（子）も順にたどる
const blockParts = (blocks: unknown[]): TextPart[] =>
	blocks.flatMap((block) =>
		isRecord(block)
			? [
					...inlineParts(block.content),
					...youtubeParts(block),
					"\n",
					...(Array.isArray(block.children) ? blockParts(block.children) : []),
				]
			: [],
	);

const parseParts = (content: string): TextPart[] => {
	try {
		const value: unknown = JSON.parse(content);
		if (Array.isArray(value)) return blockParts(value);
	} catch {
		// JSON でなければ、下でそのままの文字にする
	}
	return [content];
};

// 本文ごとに、取り出した結果を覚えておく（入力のたびに全メモの JSON を読み直さないため）
// 本文の文字列をキーにするので、書き換えたメモだけが読み直しになる。増えすぎたら捨てて作り直す
const cache = new Map<string, TextPart[]>();
const CACHE_LIMIT = 1000;

const partsOf = (content: string) => {
	const cached = cache.get(content);
	if (cached) return cached;
	if (cache.size >= CACHE_LIMIT) cache.clear();
	const parts = parseParts(content);
	cache.set(content, parts);
	return parts;
};

/**
 * 本文から、画面に見えている文字を取り出す
 * @param titleOfMemo ページへのリンクのリンク先の ID から、表示するタイトルを返す
 */
export const memoTextOf = (content: string, titleOfMemo: (memoId: number) => string) =>
	partsOf(content)
		.map((part) => (typeof part === "string" ? part : titleOfMemo(part.memoId)))
		.join("");
