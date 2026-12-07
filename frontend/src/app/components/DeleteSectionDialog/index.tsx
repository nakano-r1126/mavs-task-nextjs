"use client";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Section } from "@/app/types/Section";

/**
 * セクションを削除する前の確認ダイアログ
 * section が undefined のときは閉じている
 */
export default function DeleteSectionDialog({
	section,
	memoCount,
	onCancel,
	onConfirm,
}: {
	section: Section | undefined;
	// 中のメモ（中のメモの中のメモも含む）の数。一緒に消えることを伝える
	memoCount: number;
	onCancel: () => void;
	onConfirm: (section: Section) => void;
}) {
	return (
		<AlertDialog open={section !== undefined} onOpenChange={(open) => !open && onCancel()}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>セクション「{section?.name}」を削除しますか？</AlertDialogTitle>
					<AlertDialogDescription>
						{memoCount > 0
							? `中のメモ（${memoCount} 件）も一緒に削除されます。削除したメモは元に戻せません。`
							: "中にメモはありません。"}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>キャンセル</AlertDialogCancel>
					<AlertDialogAction variant="destructive" onClick={() => section && onConfirm(section)}>
						削除する
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
