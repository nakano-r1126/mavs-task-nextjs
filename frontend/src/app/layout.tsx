import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "メモアプリ",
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
