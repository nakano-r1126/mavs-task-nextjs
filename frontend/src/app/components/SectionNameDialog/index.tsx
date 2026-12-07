"use client";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Props = {
	open: boolean;
	title: string;
	// 名前の変更では今の名前、作成では空
	initialName: string;
	submitLabel: string;
	onCancel: () => void;
	// 保存できたら閉じるのは、呼び出す側が決める（失敗したときは、入力を残したまま開いておく）
	onSubmit: (name: string) => Promise<void>;
};

/**
 * セクションの名前を入れるダイアログ（作成と名前の変更で使う）
 * 開くたびに入力を初めの値に戻すため、呼び出す側で key を変えて作り直す
 */
export default function SectionNameDialog({ open, title, initialName, submitLabel, onCancel, onSubmit }: Props) {
	const [name, setName] = useState(initialName);
	// 保存している間はボタンを押せなくする（二重に作らないため）
	const [saving, setSaving] = useState(false);
	// 空白だけの名前は API でもはじくので、押せなくしておく
	const valid = name.trim().length > 0;

	const handleSubmit = async (event: FormEvent) => {
		event.preventDefault();
		if (!valid || saving) return;
		setSaving(true);
		await onSubmit(name.trim());
		setSaving(false);
	};

	return (
		<Dialog open={open} onOpenChange={(value) => !value && onCancel()}>
			<DialogContent className="sm:max-w-sm">
				<form onSubmit={handleSubmit} className="grid gap-4">
					<DialogHeader>
						<DialogTitle>{title}</DialogTitle>
						<DialogDescription>サイドバーの見出しになります。</DialogDescription>
					</DialogHeader>
					<Input
						aria-label="セクションの名前"
						placeholder="例：仕事"
						value={name}
						maxLength={255}
						onChange={(event) => setName(event.target.value)}
					/>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onCancel}>
							キャンセル
						</Button>
						<Button type="submit" disabled={!valid || saving}>
							{submitLabel}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
