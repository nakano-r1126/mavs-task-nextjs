"use client";
import { type MouseEvent, type RefObject, useEffect, useRef, useState } from "react";
import {
	BlockNoteEditor,
	BlockNoteSchema,
	defaultBlockSpecs,
	defaultStyleSpecs,
	filterSuggestionItems,
} from "@blocknote/core";
import { ja } from "@blocknote/core/locales";
import {
	BasicTextStyleButton,
	BlockTypeSelect,
	CreateLinkButton,
	DragHandleMenu,
	FormattingToolbar,
	FormattingToolbarController,
	NestBlockButton,
	RemoveBlockItem,
	SideMenu,
	SideMenuController,
	SuggestionMenuController,
	UnnestBlockButton,
	blockTypeSelectItems,
	getDefaultReactSlashMenuItems,
	useCreateBlockNote,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";
import "@blocknote/shadcn/style.css";

/**
 * 使えるブロックと文字の飾りを、マークダウンで表せるものだけに絞る
 * 本文はマークダウンの文字列で保存するので、表せないもの（色・下線・画像・トグルなど）を使えると、
 * 保存して開き直したときに消えてしまうため
 */
const schema = BlockNoteSchema.create({
	blockSpecs: {
		paragraph: defaultBlockSpecs.paragraph,
		heading: defaultBlockSpecs.heading,
		bulletListItem: defaultBlockSpecs.bulletListItem,
		numberedListItem: defaultBlockSpecs.numberedListItem,
		checkListItem: defaultBlockSpecs.checkListItem,
		quote: defaultBlockSpecs.quote,
		codeBlock: defaultBlockSpecs.codeBlock,
		divider: defaultBlockSpecs.divider,
	},
	styleSpecs: {
		bold: defaultStyleSpecs.bold,
		italic: defaultStyleSpecs.italic,
		strike: defaultStyleSpecs.strike,
		code: defaultStyleSpecs.code,
	},
});

// 「/」のメニューから外す項目
// - 折りたたみの見出し：マークダウンでは表せない
// - 絵文字：絵文字のデータを外部の CDN から読み込む
// （React 用の項目には key がないので、日本語の辞書にある項目名で見分ける）
const hiddenSlashMenuItems = new Set([
	ja.slash_menu.toggle_heading.title,
	ja.slash_menu.toggle_heading_2.title,
	ja.slash_menu.toggle_heading_3.title,
	ja.slash_menu.emoji.title,
]);

// ブロックの取っ手（⠿）を押したときのメニュー。「色を変更」はマークダウンで表せないので外し、「削除」だけにする
const MemoDragHandleMenu = () => (
	<DragHandleMenu>
		<RemoveBlockItem>{ja.drag_handle.delete_menuitem}</RemoveBlockItem>
	</DragHandleMenu>
);

// マークダウンをブロックに変える専用のエディター（画面には出さない）
// 開いたときの本文を、エディターを作る時点で入れるために使う（あとから入れ替えると、元に戻す（Ctrl+Z）で本文が消えるため）
const parser = BlockNoteEditor.create({ schema });

// 空のメモは、エディターの初期値（空の段落 1 つ）のままにする
const toBlocks = (markdown: string) => {
	const blocks = parser.tryParseMarkdownToBlocks(markdown);
	return blocks.length > 0 ? blocks : undefined;
};

type Props = {
	// 開いたときの本文（マークダウン）
	markdown: string;
	// 本文が変わるたびに、マークダウンにして渡す
	onChange: (markdown: string) => void;
	// タイトルで Enter を押したときに本文へ移れるよう、フォーカスする関数を親に渡す
	focusRef: RefObject<(() => void) | null>;
};

/**
 * 本文のブロックエディター（BlockNote）
 * ブラウザでしか動かないので、親からは next/dynamic の ssr: false で読み込む
 */
export default function MemoContentEditor({ markdown, onChange, focusRef }: Props) {
	// 開いたときの本文を入れてエディターを作る（メモを切り替えると、親が key を変えてこの部品ごと作り直す）
	// （変換は最初の 1 回だけでよいので、useState の初期化関数で行う）
	const [initialContent] = useState(() => toBlocks(markdown));
	// メニューなどの表示は日本語にする
	const editor = useCreateBlockNote({ schema, initialContent, dictionary: ja });
	// 最後に親へ渡した本文。マークダウンに直すと、保存されていた文字列と書き方が少し変わる（"-" が "*" になるなど）ので、
	// 開いた時点の本文を基準にし、それと変わったときだけ保存する（開いただけで保存が走らないように）
	const lastMarkdown = useRef<string | null>(null);

	useEffect(() => {
		lastMarkdown.current = editor.blocksToMarkdownLossy(editor.document);
		focusRef.current = () => editor.focus();
	}, [editor, focusRef]);

	// 本文の下の空いているところ（画面の下まで）をクリックしたら、最後のブロックの末尾にカーソルを置く（Notion と同じ）
	const focusEnd = (event: MouseEvent<HTMLDivElement>) => {
		if (event.target !== event.currentTarget) return;
		event.preventDefault();
		const lastBlock = editor.document[editor.document.length - 1];
		editor.setTextCursorPosition(lastBlock, "end");
		editor.focus();
	};

	return (
		<div className="min-h-[50vh] flex-1 cursor-text pb-24" onMouseDown={focusEnd}>
			<BlockNoteView
				editor={editor}
				// 絵文字のピッカーは、絵文字のデータを外部の CDN から読み込むので使わない
				emojiPicker={false}
				// 「/」のメニューは、外す項目を除いたものを自分で出す
				slashMenu={false}
				// 文字を選んだときのバーも、マークダウンで表せないもの（左右・中央揃え）を除いて自分で出す
				formattingToolbar={false}
				// ブロックの取っ手のメニューも、「色を変更」を除いて自分で出す
				sideMenu={false}
				theme="light"
				onChange={() => {
					const next = editor.blocksToMarkdownLossy(editor.document);
					if (next === lastMarkdown.current) return;
					lastMarkdown.current = next;
					onChange(next);
				}}
			>
				<SideMenuController sideMenu={() => <SideMenu dragHandleMenu={MemoDragHandleMenu} />} />
				<FormattingToolbarController
					formattingToolbar={() => (
						<FormattingToolbar>
							{/* ブロックの種類の切り替えからも、折りたたみの見出しを外す（マークダウンでは表せない） */}
							<BlockTypeSelect
								items={blockTypeSelectItems(editor).filter((item) => item.props?.isToggleable !== true)}
							/>
							<BasicTextStyleButton basicTextStyle="bold" />
							<BasicTextStyleButton basicTextStyle="italic" />
							<BasicTextStyleButton basicTextStyle="strike" />
							<BasicTextStyleButton basicTextStyle="code" />
							<NestBlockButton />
							<UnnestBlockButton />
							<CreateLinkButton />
						</FormattingToolbar>
					)}
				/>
				<SuggestionMenuController
					triggerCharacter="/"
					getItems={async (query) =>
						filterSuggestionItems(
							getDefaultReactSlashMenuItems(editor).filter((item) => !hiddenSlashMenuItems.has(item.title)),
							query,
						)
					}
				/>
			</BlockNoteView>
		</div>
	);
}
