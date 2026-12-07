import { useEffect, useRef } from "react";

const isArrowKey = (code: string) => code === "ArrowUp" || code === "ArrowDown";

/**
 * サイドバーのキーボードでの並べ替えを、2 通りのやり方で使えるようにする
 * 1. 押して離してから運ぶ：Space を押して離す → ↑↓ で動かす → もう一度 Space で置く（dnd-kit の初期の動き）
 * 2. 押したまま運ぶ：Space を押したまま ↑↓ で動かす → Space を離したら置く
 *
 * dnd-kit は Space を「持ち上げる／置く」の切り替えにしている。Space を押したままにすると、ブラウザが Space を何度も送る（キーリピート）ので、
 * 持ち上げた直後に置かれ、また持ち上げ…と勝手に切り替わってしまう。そこで、
 * - 繰り返しの Space は、dnd-kit に届く前に止める（dnd-kit はキーを document で受け取るので、それより先に受け取る window で止める）
 * - Space を押している間に ↑↓ を押していたら、Space を離したときに「置く」（Space）を dnd-kit に伝える
 */
export const useHoldSpaceToDrop = () => {
	// メモの一覧（この中にフォーカスがあるときだけ、繰り返しの Space を止める。本文で Space を押しっぱなしにしたときは止めない）
	const listRef = useRef<HTMLUListElement>(null);
	// キーボードで持ち上げているか
	const dragging = useRef(false);
	// Space を押しているか
	const spaceHeld = useRef(false);
	// Space を押している間に ↑↓ で動かしたか
	const movedWhileHeld = useRef(false);

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			const inList = event.target instanceof Node && Boolean(listRef.current?.contains(event.target));
			if (!dragging.current && !inList) return;

			if (event.code === "Space") {
				if (event.repeat) {
					// 押したままの繰り返しは、持ち上げる／置くとして扱わない（ページのスクロールも止める）
					event.preventDefault();
					event.stopImmediatePropagation();
					return;
				}
				spaceHeld.current = true;
				movedWhileHeld.current = false;
				return;
			}
			if (dragging.current && spaceHeld.current && isArrowKey(event.code)) movedWhileHeld.current = true;
		};

		const handleKeyUp = (event: KeyboardEvent) => {
			if (event.code !== "Space") return;
			spaceHeld.current = false;
			if (!dragging.current || !movedWhileHeld.current) return;
			movedWhileHeld.current = false;
			// 押したまま運んで離した：dnd-kit に Space を送って置いてもらう
			document.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true, cancelable: true }));
		};

		// 押していた途中で別のウィンドウに切り替えたときなど、Space を離したことが届かないことがあるので、そのときは押していない扱いにする
		const handleBlur = () => {
			spaceHeld.current = false;
			movedWhileHeld.current = false;
		};

		window.addEventListener("keydown", handleKeyDown, true);
		window.addEventListener("keyup", handleKeyUp, true);
		window.addEventListener("blur", handleBlur);
		return () => {
			window.removeEventListener("keydown", handleKeyDown, true);
			window.removeEventListener("keyup", handleKeyUp, true);
			window.removeEventListener("blur", handleBlur);
		};
	}, []);

	return {
		listRef,
		// キーボードで持ち上げている最中か（そのときの ↑↓ は「動かす」。持ち上げていなければ「メモを移る」）
		isKeyboardDragging: () => dragging.current,
		// dnd-kit の onDragStart・onDragEnd・onDragCancel から呼ぶ（キーボードで持ち上げたときだけ true）
		setKeyboardDragging: (value: boolean) => {
			dragging.current = value;
		},
	};
};
