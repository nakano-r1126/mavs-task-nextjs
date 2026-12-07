import { NotebookPenIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * アプリのロゴ（アイコン＋「メモアプリ」）。サイドバーの上と、サインイン・登録の画面で使う
 */
export default function BrandLogo({ className }: { className?: string }) {
	return (
		<span className={cn("flex items-center gap-2 font-semibold tracking-tight", className)}>
			<span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
				<NotebookPenIcon className="size-4" />
			</span>
			メモアプリ
		</span>
	);
}
