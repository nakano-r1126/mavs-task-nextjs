import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

/**
 * 入力欄 1 つ分（ラベル・入力欄・エラー）。サインインとユーザー登録で同じ見た目にする
 */
export default function FormField({
	id,
	label,
	error,
	children,
}: {
	id: string;
	label: string;
	error?: string;
	children: ReactNode;
}) {
	return (
		<div className="grid gap-2">
			<Label htmlFor={id}>{label}</Label>
			{children}
			{error && (
				<p id={`${id}-error`} className="text-sm text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}
