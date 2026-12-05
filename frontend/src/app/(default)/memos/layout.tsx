"use client";
import Sidebar from "@/app/components/Sidebar";
import { MemosProvider } from "@/app/contexts/memos";
import { useRequireLogin } from "@/app/hooks/useRequireLogin";

/**
 * メモの画面の共通レイアウト（左にサイドバー、右にエディター）
 * /memos と /memos/[id] で共通なので、メモを切り替えてもサイドバーは作り直さず、一覧も取り直さない
 */
export default function MemosLayout({ children }: { children: React.ReactNode }) {
	const ready = useRequireLogin();
	if (!ready) {
		return <p className="flex h-screen items-center justify-center text-sm text-muted-foreground">読み込み中…</p>;
	}

	return (
		<MemosProvider>
			<div className="flex h-screen">
				<Sidebar />
				<main className="flex-1 overflow-y-auto">{children}</main>
			</div>
		</MemosProvider>
	);
}
