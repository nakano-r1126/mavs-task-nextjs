"use client";
import {
	type DefaultReactSuggestionItem,
	type SuggestionMenuProps,
	useComponentsContext,
	useDictionary,
} from "@blocknote/react";

// 「@」のメニューの 1 項目。どのメモへのリンクかを、メモの ID で持つ
export type PageLinkItem = DefaultReactSuggestionItem & { memoId: number };

/**
 * 「@」のメニュー（ほかのメモへのリンクを選ぶ）
 * BlockNote の初めのメニューは、項目のタイトルを React の key にするので、同じタイトルのメモが 2 つあると
 * 「同じ key の子が 2 つある」エラーになる（項目が重なったり消えたりすることもある）
 * そこで、見た目の部品（shadcn 版）はそのまま使い、key だけメモの ID にしたメニューを自分で描く
 */
export default function PageLinkMenu({ items, loadingState, selectedIndex, onItemClick }: SuggestionMenuProps<PageLinkItem>) {
	const components = useComponentsContext();
	const dictionary = useDictionary();
	if (!components) return null;
	const Menu = components.SuggestionMenu;

	return (
		<Menu.Root id="bn-suggestion-menu" className="bn-suggestion-menu">
			{items.map((item, index) => (
				<Menu.Item
					key={item.memoId}
					className="bn-suggestion-menu-item"
					item={item}
					// キーボードで選んでいる項目を、BlockNote が ID で探してスクロールする
					id={`bn-suggestion-menu-item-${index}`}
					isSelected={index === selectedIndex}
					onClick={() => onItemClick?.(item)}
				/>
			))}
			{items.length === 0 && loadingState !== "loading-initial" && (
				<Menu.EmptyItem className="bn-suggestion-menu-item">{dictionary.suggestion_menu.no_items_title}</Menu.EmptyItem>
			)}
			{(loadingState === "loading-initial" || loadingState === "loading") && (
				<Menu.Loader className="bn-suggestion-menu-loader" />
			)}
		</Menu.Root>
	);
}
