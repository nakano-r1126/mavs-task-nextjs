"use client";
import LoginGateMessage from "@/app/components/LoginGateMessage";
import Sidebar from "@/app/components/Sidebar";
import { MemosProvider } from "@/app/contexts/memos";
import { usePreventPageSelectAll } from "@/app/hooks/usePreventPageSelectAll";
import { useRequireLogin } from "@/app/hooks/useRequireLogin";

/**
 * メモの画面の共通レイアウト（左にサイドバー、右にエディター）
 * /memos と /memos/[id] で共通なので、メモを切り替えてもサイドバーは作り直さず、一覧も取り直さない
 */
export default function MemosLayout({ children }: { children: React.ReactNode }) {
	const gate = useRequireLogin();
	// サイドバーの余白などで ⌘A を押しても、画面全体が選ばれないようにする
	usePreventPageSelectAll();
	if (gate.status !== "ready") return <LoginGateMessage gate={gate} />;

	return (
		<MemosProvider>
			{/* 画面全体をサイドバーの色にし、右のエディターを角の丸い白い「紙」として浮かせる */}
			<div className="flex h-screen bg-sidebar">
				<Sidebar />
				<main className="my-2 mr-2 flex-1 overflow-y-auto rounded-2xl border bg-background shadow-sm">{children}</main>
			</div>
		</MemosProvider>
	);
}
