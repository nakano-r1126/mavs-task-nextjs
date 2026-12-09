"use client";
import { type ReactNode, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

type Props = {
	// 吹き出しを出す場所（選んだ文字・印の付いた文字の、画面の上での位置）
	anchor: DOMRect;
	label: string;
	onClose: () => void;
	children: ReactNode;
};

// 吹き出しの幅（px）。画面の右からはみ出さないように、左の位置を決めるのに使う
const WIDTH = 320;

/**
 * 本文の文字の下に出す吹き出し（選択箇所へのコメント）
 * 本文のエディター（contenteditable）の外に描く（中に描くと、入力欄への入力やクリックをエディターが受け取ってしまうため）
 * 外をクリックするか Esc で閉じる
 */
export default function CommentPopover({ anchor, label, onClose, children }: Props) {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const closeOnOutside = (event: MouseEvent) => {
			if (event.target instanceof Node && ref.current?.contains(event.target)) return;
			onClose();
		};
		const closeOnEscape = (event: KeyboardEvent) => {
			if (event.key === "Escape") onClose();
		};
		document.addEventListener("mousedown", closeOnOutside);
		document.addEventListener("keydown", closeOnEscape);
		return () => {
			document.removeEventListener("mousedown", closeOnOutside);
			document.removeEventListener("keydown", closeOnEscape);
		};
	}, [onClose]);

	const left = Math.max(8, Math.min(anchor.left, window.innerWidth - WIDTH - 8));
	return createPortal(
		<div
			ref={ref}
			role="dialog"
			aria-label={label}
			style={{ top: anchor.bottom + 8, left, width: WIDTH }}
			className="fixed z-50 max-h-[60vh] overflow-y-auto rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg"
		>
			{/* 吹き出しの三角 */}
			<span
				aria-hidden="true"
				style={{ left: Math.min(Math.max(anchor.left - left + 12, 12), WIDTH - 20) }}
				className="absolute -top-1.5 size-3 rotate-45 border-t border-l bg-popover"
			/>
			{children}
		</div>,
		document.body,
	);
}
