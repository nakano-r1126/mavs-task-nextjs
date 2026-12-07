import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
	title: "メモアプリ",
};

// スマートフォンでキーボードが出たときに、画面の高さを縮めて入力中の行が隠れないようにする（BlockNote が推奨する設定）
export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	interactiveWidget: "resizes-content",
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="ja">
			{/* 文字の色・背景・フォントは globals.css のテーマ（shadcn/ui の CSS 変数）に合わせる */}
			<body className="bg-background font-sans text-foreground antialiased">{children}</body>
		</html>
	);
}
