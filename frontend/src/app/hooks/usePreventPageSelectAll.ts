import { useEffect } from "react";

// 文字を入力できる場所か（入力欄・テキストエリア・本文のエディターなど、contenteditable の中）
const isEditable = (element: Element | null) =>
	element instanceof HTMLInputElement ||
	element instanceof HTMLTextAreaElement ||
	(element instanceof HTMLElement && element.isContentEditable);

/**
 * 入力できる場所の外で ⌘A（Windows は Ctrl+A）を押したときに、画面全体が選ばれないようにする
 * サイドバーの余白などをクリックしてから押すと、ブラウザの全選択で、サイドバーのメモの名前・日時・ボタンの文字まで選ばれてしまうため
 * タイトルや本文の中で押したときは、今までどおり（タイトルの文字だけ・本文だけが選ばれる）
 */
export const usePreventPageSelectAll = () => {
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() !== "a" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
			if (isEditable(document.activeElement)) return;
			event.preventDefault();
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, []);
};
