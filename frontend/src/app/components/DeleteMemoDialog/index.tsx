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
import type { Article } from "@/app/types/Article";
import { titleOf } from "@/app/lib/format";

/**
 * メモを削除する前の確認ダイアログ（ブラウザ標準の confirm() ではなく、画面内に出す）
 * memo が undefined のときは閉じている
 */
export default function DeleteMemoDialog({
	memo,
	onCancel,
	onConfirm,
}: {
	memo: Article | undefined;
	onCancel: () => void;
	onConfirm: (memo: Article) => void;
}) {
	return (
		<AlertDialog open={memo !== undefined} onOpenChange={(open) => !open && onCancel()}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>「{memo ? titleOf(memo) : ""}」を削除しますか？</AlertDialogTitle>
					<AlertDialogDescription>削除したメモは元に戻せません。</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>キャンセル</AlertDialogCancel>
					<AlertDialogAction variant="destructive" onClick={() => memo && onConfirm(memo)}>
						削除する
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
