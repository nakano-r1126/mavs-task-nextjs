"use client";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

type Props = {
	// 送る。成功したら true（入力欄を空にする）
	onSubmit: (body: string) => Promise<boolean>;
	placeholder: string;
	submitLabel: string;
	initialBody?: string;
	autoFocus?: boolean;
	// 書き直しのときの「やめる」
	onCancel?: () => void;
	className?: string;
};

// API と同じく、2000 文字まで（DB の列が VARCHAR(2000)）
const MAX_LENGTH = 2000;

/**
 * コメントの入力欄。⌘＋Enter（Windows は Ctrl＋Enter）でも送れる。Enter は改行（コメントは何行でも書けるため）
 */
export default function CommentForm({
	onSubmit,
	placeholder,
	submitLabel,
	initialBody = "",
	autoFocus,
	onCancel,
	className,
}: Props) {
	const [body, setBody] = useState(initialBody);
	const [sending, setSending] = useState(false);
	const canSubmit = body.trim() !== "" && !sending;

	const submit = async (event?: FormEvent) => {
		event?.preventDefault();
		if (!canSubmit) return;
		setSending(true);
		const ok = await onSubmit(body.trim());
		setSending(false);
		if (ok) setBody("");
	};

	return (
		<form onSubmit={submit} className={cn("flex flex-col gap-2", className)}>
			<textarea
				aria-label={placeholder}
				value={body}
				maxLength={MAX_LENGTH}
				rows={2}
				placeholder={placeholder}
				autoFocus={autoFocus}
				onChange={(event) => setBody(event.target.value)}
				onKeyDown={(event) => {
					if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) {
						event.preventDefault();
						void submit();
					}
					if (event.key === "Escape" && onCancel) {
						event.preventDefault();
						onCancel();
					}
				}}
				className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
			/>
			<div className="flex justify-end gap-2">
				{onCancel && (
					<Button type="button" variant="ghost" size="sm" onClick={onCancel}>
						やめる
					</Button>
				)}
				<Button type="submit" size="sm" disabled={!canSubmit}>
					{submitLabel}
				</Button>
			</div>
		</form>
	);
}
