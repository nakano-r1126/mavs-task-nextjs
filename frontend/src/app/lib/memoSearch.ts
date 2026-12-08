import { titleOf } from "@/app/lib/format";
import { memoTextOf } from "@/app/lib/memoText";
import type { Article } from "@/app/types/Article";
import type { Section } from "@/app/types/Section";

// 検索の範囲：すべてのメモか、1 つのセクション（null は一番上の「メモ」）の中だけか
export type SearchScope = { kind: "all" } | { kind: "section"; sectionId: number | null };

// 表示する文字のかたまり。hit が true のところは、探した言葉に当たったところ（色を付ける）
export type Segment = { text: string; hit: boolean };

export type SearchResult = {
	memo: Article;
	// どこにあるか（「仕事 / 会議メモ」のように、セクションと親のメモのタイトル）
	path: string;
	title: Segment[];
	// 本文の当たったところの前後。本文に当たらず、タイトルだけに当たったときはない
	snippet?: Segment[];
	// 本文の中で当たった数
	count: number;
};

// カタカナをひらがなにする（ァ〜ヶ。文字の番号が 0x60 ずつずれて並んでいるので、引くだけで対応するひらがなになる）
// 長音の「ー」や、対応するひらがなのない「ヷ」などはそのまま
const toHiragana = (text: string) =>
	text.replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));

/**
 * 比べるための形にそろえる（全角・半角、大文字・小文字、カタカナ・ひらがなを区別しない）
 * 半角のカタカナは、NFKC で全角のカタカナになってから、ひらがなになる
 * 1 文字ずつそろえ、そろえたあとの位置から元の位置へ戻れる表（map）も作る（当たったところに、元の文字のまま色を付けるため）
 * 半角の濁点・半濁点（ﾞ ﾟ）は、前の文字と一緒にそろえる（「ﾃﾞ」を 1 文字ずつそろえると「て」と濁点に分かれ、「で」と一致しないため）
 */
const fold = (text: string) => {
	let folded = "";
	const map: number[] = [];
	let index = 0;
	for (const unit of text.match(/[\s\S][ﾞﾟ]?/gu) ?? []) {
		const normalized = toHiragana(unit.normalize("NFKC").toLowerCase());
		for (let i = 0; i < normalized.length; i++) map.push(index);
		folded += normalized;
		index += unit.length;
	}
	map.push(index);
	return { folded, map };
};

// 探す言葉に分ける（空白で区切ると、すべての言葉を含むメモだけを出す）
const termsOf = (query: string) => fold(query).folded.split(/\s+/).filter((term) => term !== "");

// 当たったところを、元の文字の位置の範囲で返す（重なりはまとめる）
const hitRanges = (text: string, terms: string[]) => {
	const { folded, map } = fold(text);
	const ranges: [number, number][] = [];
	for (const term of terms) {
		for (let at = folded.indexOf(term); at !== -1; at = folded.indexOf(term, at + term.length)) {
			ranges.push([map[at], map[at + term.length]]);
		}
	}
	ranges.sort((a, b) => a[0] - b[0]);
	return ranges.reduce<[number, number][]>((merged, range) => {
		const last = merged[merged.length - 1];
		if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
		else merged.push([...range]);
		return merged;
	}, []);
};

// 文字の一部（start から end まで）を、当たったところで分ける
const toSegments = (text: string, ranges: [number, number][], start = 0, end = text.length): Segment[] => {
	const segments: Segment[] = [];
	let at = start;
	for (const [from, to] of ranges) {
		if (to <= start || from >= end) continue;
		if (from > at) segments.push({ text: text.slice(at, from), hit: false });
		segments.push({ text: text.slice(Math.max(from, start), Math.min(to, end)), hit: true });
		at = Math.min(to, end);
	}
	if (at < end) segments.push({ text: text.slice(at, end), hit: false });
	return segments;
};

// 本文の、最初に当たったところの前後を切り出す（前 20 文字・後ろ 60 文字）
const snippetOf = (text: string, ranges: [number, number][]): Segment[] => {
	const start = Math.max(0, ranges[0][0] - 20);
	const end = Math.min(text.length, ranges[0][0] + 60);
	const segments = toSegments(text, ranges, start, end);
	if (start > 0) segments.unshift({ text: "…", hit: false });
	if (end < text.length) segments.push({ text: "…", hit: false });
	return segments;
};

/**
 * メモを探す
 * - タイトルと、本文の見えている文字（ブロックの JSON の形を表す言葉は除く）から探す
 * - 空白で区切ると、すべての言葉を（タイトルと本文のどこかに）含むメモだけを出す
 * - 範囲がセクションのときは、そのセクションの一番上のメモと、その中のメモ（子・孫…）から探す
 * - 並び順：タイトルに当たったメモが先。その中は更新日時の新しい順
 */
export const searchMemos = (
	memos: Article[],
	sections: Section[],
	query: string,
	scope: SearchScope,
): SearchResult[] => {
	const terms = termsOf(query);
	if (terms.length === 0) return [];

	const byId = new Map(memos.map((memo) => [memo.id, memo]));
	const sectionNames = new Map<number | null, string>([
		[null, "メモ"],
		...sections.map((section): [number, string] => [section.id, section.name]),
	]);
	// 親をたどって、上の階層から順に並べる（一番上のメモのセクションが、そのメモのセクション）
	const ancestorsOf = (memo: Article) => {
		const list: Article[] = [];
		for (let parent = memo.parentId === null ? undefined : byId.get(memo.parentId); parent; ) {
			list.unshift(parent);
			parent = parent.parentId === null ? undefined : byId.get(parent.parentId);
		}
		return list;
	};
	const titleOfMemo = (memoId: number) => {
		const memo = byId.get(memoId);
		return memo ? titleOf(memo) : "削除されたメモ";
	};

	const results = memos.flatMap((memo): { result: SearchResult; titleHit: boolean }[] => {
		const ancestors = ancestorsOf(memo);
		const sectionId = (ancestors[0] ?? memo).sectionId;
		if (scope.kind === "section" && sectionId !== scope.sectionId) return [];

		const title = titleOf(memo);
		// 改行（ブロックの区切り）は空白にまとめる（結果の 1 行に、本文をつなげて出すため）
		const body = memoTextOf(memo.content, titleOfMemo).replace(/\s+/g, " ").trim();
		const foldedTitle = fold(title).folded;
		const foldedBody = fold(body).folded;
		if (!terms.every((term) => foldedTitle.includes(term) || foldedBody.includes(term))) return [];

		const titleRanges = memo.title === "" ? [] : hitRanges(title, terms);
		const bodyRanges = hitRanges(body, terms);
		return [
			{
				result: {
					memo,
					path: [sectionNames.get(sectionId) ?? "メモ", ...ancestors.map(titleOf)].join(" / "),
					title: toSegments(title, titleRanges),
					snippet: bodyRanges.length > 0 ? snippetOf(body, bodyRanges) : undefined,
					count: bodyRanges.length,
				},
				titleHit: titleRanges.length > 0,
			},
		];
	});

	return results
		.sort(
			(a, b) =>
				Number(b.titleHit) - Number(a.titleHit) ||
				Date.parse(b.result.memo.updatedAt) - Date.parse(a.result.memo.updatedAt),
		)
		.map(({ result }) => result);
};
