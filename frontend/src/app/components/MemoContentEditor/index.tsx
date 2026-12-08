"use client";
import { type MouseEvent, type RefObject, useEffect, useRef, useState } from "react";
import {
	BlockNoteEditor,
	BlockNoteSchema,
	defaultBlockSpecs,
	defaultInlineContentSpecs,
	filterSuggestionItems,
	insertOrUpdateBlockForSlashMenu,
} from "@blocknote/core";
import { SuggestionMenu } from "@blocknote/core/extensions";
import { ja } from "@blocknote/core/locales";
import {
	type DefaultReactSuggestionItem,
	SuggestionMenuController,
	getDefaultReactSlashMenuItems,
	useCreateBlockNote,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";
import "@blocknote/shadcn/style.css";
import { FileTextIcon, ImageIcon, LinkIcon, PlayIcon } from "lucide-react";
import { toast } from "sonner";
import { sectionIdsOf, useMemos } from "@/app/contexts/memos";
import { useApi } from "@/app/hooks/useApi";
import { titleOf } from "@/app/lib/format";
import { isImageFile, uploadImage } from "@/app/lib/image";
import { ancestorsOf, flattenTree } from "@/app/lib/memoTree";
import { youtubeVideoIdOf } from "@/app/lib/youtube";
import PageLinkMenu, { type PageLinkItem } from "./PageLinkMenu";
import { pageLinkSpec } from "./pageLink";
import { imageBlockSpec } from "./imageBlock";
import { youtubeBlockSpec } from "./youtubeBlock";

/**
 * 使えるブロック。標準の画像・動画・音声・ファイルは外す（URL で外部のサイトから読み込めてしまうため）
 * 文字の飾り（太字・下線・文字の色・背景の色など）は、標準のものをすべて使う
 * 「/」のメニューと、ブロックの種類の切り替えは、ここにあるブロックの項目だけを自動で出す
 * 文の中には、標準の文字とリンクのほかに、ほかのメモへのリンク（pageLink）を入れられる
 * YouTube の動画だけは、カード（youtube）で入れられる（情報とサムネイルは backend が決まった場所から取る。再生は ▶ を押したときだけ）
 * 画像は、自分で上げたものだけを入れられる（memoImage。本文には画像の ID だけを書き、表示は自分の API から読む）
 */
const { audio, file, image, video, ...blockSpecs } = defaultBlockSpecs;
const schema = BlockNoteSchema.create({
	blockSpecs: { ...blockSpecs, youtube: youtubeBlockSpec(), memoImage: imageBlockSpec() },
	inlineContentSpecs: { ...defaultInlineContentSpecs, pageLink: pageLinkSpec },
});

type MemoBlock = typeof schema.PartialBlock;

// 「/」のメニューから外す項目：絵文字（絵文字のデータを外部の CDN から読み込む）
// （React 用の項目には key がないので、日本語の辞書にある項目名で見分ける）
const hiddenSlashMenuItems = new Set([ja.slash_menu.emoji.title]);

// 保存されていた JSON が、このエディターのブロックの形か（種類がスキーマにあり、中のブロックも同じ形か）
// 形が違うものを渡すとエディターが作れないので、先に確かめる
const isBlock = (value: unknown): value is MemoBlock =>
	typeof value === "object" &&
	value !== null &&
	"type" in value &&
	typeof value.type === "string" &&
	value.type in schema.blockSchema &&
	(!("children" in value) || isBlockList(value.children));

const isBlockList = (value: unknown): value is MemoBlock[] => Array.isArray(value) && value.every(isBlock);

// JSON として読めて、ブロックの形なら、そのブロックを返す（読めなければ undefined）
const parseBlocks = (content: string) => {
	try {
		const value: unknown = JSON.parse(content);
		return isBlockList(value) ? value : undefined;
	} catch {
		return undefined;
	}
};

// マークダウンをブロックに変える専用のエディター（画面には出さない）
// 本文を JSON で保存する前に作ったメモ（マークダウン）や、API から直接書いた本文を開くために使う
const markdownParser = BlockNoteEditor.create({ schema });

/**
 * 保存されていた本文を、エディターのブロックにする
 * - ブロックの JSON（今の保存の形）なら、そのまま使う
 * - それ以外は、マークダウン（前の保存の形）として読む。普通の文章も、そのまま段落になる
 * 空のメモは、エディターの初期値（空の段落 1 つ）のままにする
 */
const toBlocks = (content: string) => {
	if (content.trim() === "") return undefined;
	const blocks = parseBlocks(content) ?? markdownParser.tryParseMarkdownToBlocks(content);
	return blocks.length > 0 ? blocks : undefined;
};

type Props = {
	// 開いたときの本文（ブロックの JSON。前に保存したメモはマークダウン）
	content: string;
	// 本文が変わるたびに、ブロックの JSON にして渡す
	onChange: (content: string) => void;
	// タイトルで Enter を押したときに本文へ移れるよう、フォーカスする関数を親に渡す
	focusRef: RefObject<(() => void) | null>;
};

/**
 * 本文のブロックエディター（BlockNote）
 * 本文は、エディターのブロックをそのまま JSON にして保存する（ブロックの入れ子・色・トグルなども、開き直したときに元どおりになる）
 * ブラウザでしか動かないので、親からは next/dynamic の ssr: false で読み込む
 */
export default function MemoContentEditor({ content, onChange, focusRef }: Props) {
	// 開いたときの本文を入れてエディターを作る（メモを切り替えると、親が key を変えてこの部品ごと作り直す）
	// あとから入れ替えると、元に戻す（Ctrl+Z）で本文が消えるため、作る時点で入れる。変換は最初の 1 回だけでよいので、useState の初期化関数で行う
	const [initialContent] = useState(() => toBlocks(content));
	const api = useApi();
	// 貼り付けの処理（エディターを作るときに一度だけ渡す）から、最新の api を使うため
	const apiRef = useRef(api);
	useEffect(() => {
		apiRef.current = api;
	});
	// メニューなどの表示は日本語にする
	const editor = useCreateBlockNote({
		schema,
		initialContent,
		dictionary: ja,
		// 何も書いていない行に、YouTube の動画の URL だけを貼ったら、動画のカードにする
		// 文の途中に貼ったときや、ほかの URL・文章は、これまでどおり（ふつうのリンク・文字）
		pasteHandler: ({ event, editor, defaultPasteHandler }) => {
			// 画像（スクリーンショットなど）だけを貼ったら、上げて画像のブロックにする（文字も一緒にあるときは、これまでどおり）
			const images = [...(event.clipboardData?.files ?? [])].filter(isImageFile);
			if (images.length > 0 && (event.clipboardData?.getData("text/plain") ?? "").trim() === "") {
				void pasteImages(editor, editor.getTextCursorPosition().block.id, images);
				return true;
			}
			const videoId = youtubeVideoIdOf(event.clipboardData?.getData("text/plain") ?? "");
			const block = editor.getTextCursorPosition().block;
			const isEmptyLine = block.type === "paragraph" && Array.isArray(block.content) && block.content.length === 0;
			if (!videoId || !isEmptyLine) return defaultPasteHandler();
			editor.updateBlock(block, { type: "youtube", props: { videoId } });
			// カードの下に空の行を作り、続けて書けるようにする
			const [next] = editor.insertBlocks([{ type: "paragraph" }], block, "after");
			editor.setTextCursorPosition(next, "start");
			return true;
		},
	});
	/**
	 * 貼った画像を順に上げ、貼った行（空の行ならその行を、文字のある行ならその下）に画像のブロックを入れる
	 * 上げている間に貼った行が消えていたら、今のカーソルの行に入れる
	 */
	const pasteImages = async (target: typeof editor, blockId: string, files: File[]) => {
		const loading = toast.loading("画像を上げています…");
		const imageIds: string[] = [];
		try {
			for (const file of files) imageIds.push(await uploadImage(apiRef.current, file));
		} catch (reason) {
			toast.error(reason instanceof Error ? reason.message : "画像を上げられませんでした");
		} finally {
			toast.dismiss(loading);
		}
		if (imageIds.length === 0) return;

		const block = target.getBlock(blockId) ?? target.getTextCursorPosition().block;
		const blocks: MemoBlock[] = imageIds.map((imageId) => ({ type: "memoImage", props: { imageId } }));
		const isEmptyLine = block.type === "paragraph" && Array.isArray(block.content) && block.content.length === 0;
		const inserted = isEmptyLine
			? target.replaceBlocks([block], blocks).insertedBlocks
			: target.insertBlocks(blocks, block, "after");
		// 画像の下に空の行を作り、続けて書けるようにする
		const [next] = target.insertBlocks([{ type: "paragraph" }], inserted[inserted.length - 1], "after");
		target.setTextCursorPosition(next, "start");
	};

	const { memos, sections } = useMemos();
	// 最後に親へ渡した本文。開いた時点の本文を基準にし、それと変わったときだけ保存する
	// （前の形（マークダウン）のメモも、開いただけでは保存しない。書き換えたときに JSON になる）
	const lastContent = useRef<string | null>(null);

	useEffect(() => {
		lastContent.current = JSON.stringify(editor.document);
		focusRef.current = () => editor.focus();
	}, [editor, focusRef]);

	// 本文の下の空いているところ（画面の下まで）をクリックしたら、最後のブロックの末尾にカーソルを置く（Notion と同じ）
	const focusEnd = (event: MouseEvent<HTMLDivElement>) => {
		if (event.target !== event.currentTarget) return;
		event.preventDefault();
		// 一番下のブロックへ置く。最後のブロックに中のブロックがあれば、その一番下までたどる
		// （一番上の階層の最後のブロックに置くと、そこで Enter を押したときに、中のブロックが新しい行へ移ってしまう）
		// 折りたたみ（トグル）の中には入らない（閉じていると見えないため。トグルの末尾で Enter を押すと、中はそのままで隣に新しい行ができる）
		const isToggle = (block: (typeof editor.document)[number]) =>
			block.type === "toggleListItem" || ("isToggleable" in block.props && block.props.isToggleable === true);
		let lastBlock = editor.document[editor.document.length - 1];
		while (lastBlock.children.length > 0 && !isToggle(lastBlock)) {
			lastBlock = lastBlock.children[lastBlock.children.length - 1];
		}
		editor.setTextCursorPosition(lastBlock, "end");
		editor.focus();
	};

	// 「@」のメニュー：ほかのメモへのリンクを入れる。サイドバーと同じ順に並べ、親のタイトルも小さく出す（同じタイトルのメモを見分けるため）
	const pageLinkItems = (): PageLinkItem[] =>
		flattenTree(memos ?? [], sectionIdsOf(sections)).map((memo) => ({
			memoId: memo.id,
			title: titleOf(memo),
			subtext: ancestorsOf(memos ?? [], memo.id).map(titleOf).join(" / ") || undefined,
			icon: <FileTextIcon className="size-4" />,
			// リンクのすぐ後ろで続きを書けるよう、空白を 1 つ足す
			onItemClick: () => editor.insertInlineContent([{ type: "pageLink", props: { memoId: memo.id } }, " "]),
		}));

	// 「/」のメニューの「ページへのリンク」：「@」のメニューを開く（Notion と同じく、どちらからでも入れられる）
	const pageLinkSlashItem: DefaultReactSuggestionItem = {
		title: "ページへのリンク",
		subtext: "ほかのメモへのリンクを入れる",
		aliases: ["link", "page", "mention", "りんく", "ぺーじ", "めも"],
		group: "その他",
		icon: <LinkIcon className="size-4" />,
		onItemClick: () =>
			editor.getExtension(SuggestionMenu)?.openSuggestionMenu("@", {
				deleteTriggerCharacter: true,
				ignoreQueryLength: true,
			}),
	};

	// 「/」のメニューの「YouTube の動画」：URL を入れる欄の付いたカードを作る
	const youtubeSlashItem: DefaultReactSuggestionItem = {
		title: "YouTube の動画",
		subtext: "動画のカードを入れる（URL を空の行に貼っても入る）",
		aliases: ["youtube", "video", "movie", "ゆーちゅーぶ", "どうが"],
		group: "その他",
		icon: <PlayIcon className="size-4" />,
		onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: "youtube" }),
	};

	// 「/」のメニューの「画像」：画像を選ぶ欄の付いたブロックを作る
	const imageSlashItem: DefaultReactSuggestionItem = {
		title: "画像",
		subtext: "画像を上げて入れる（スクリーンショットを空の行に貼っても入る）",
		aliases: ["image", "picture", "screenshot", "がぞう", "すくしょ"],
		group: "その他",
		icon: <ImageIcon className="size-4" />,
		onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: "memoImage" }),
	};

	return (
		<div className="min-h-[50vh] flex-1 cursor-text pb-24" onMouseDown={focusEnd}>
			<BlockNoteView
				editor={editor}
				// 絵文字のピッカーは、絵文字のデータを外部の CDN から読み込むので使わない
				emojiPicker={false}
				// 「/」のメニューは、絵文字を除いたものを自分で出す
				slashMenu={false}
				theme="light"
				onChange={() => {
					const next = JSON.stringify(editor.document);
					if (next === lastContent.current) return;
					lastContent.current = next;
					onChange(next);
				}}
			>
				<SuggestionMenuController
					triggerCharacter="/"
					getItems={async (query) =>
						filterSuggestionItems(
							[
								...getDefaultReactSlashMenuItems(editor).filter((item) => !hiddenSlashMenuItems.has(item.title)),
								pageLinkSlashItem,
								youtubeSlashItem,
								imageSlashItem,
							],
							query,
						)
					}
				/>
				{/* 項目の型（メモの ID を持つ）を BlockNote に伝える */}
				<SuggestionMenuController<(query: string) => Promise<PageLinkItem[]>>
					triggerCharacter="@"
					getItems={async (query) => filterSuggestionItems(pageLinkItems(), query)}
					// 同じタイトルのメモがあっても困らないよう、メモの ID を key にしたメニューで描く
					suggestionMenuComponent={PageLinkMenu}
				/>
			</BlockNoteView>
		</div>
	);
}
