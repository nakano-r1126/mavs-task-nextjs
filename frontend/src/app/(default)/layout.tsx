import { Toaster } from "@/components/ui/sonner";
import { LoginProvider } from "../contexts/login";

export default function DefaultLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<LoginProvider>
			{children}
			{/* 「〇〇を削除しました」などの短い通知（トースト）を、画面の下に出す */}
			<Toaster position="bottom-center" />
		</LoginProvider>
	);
}
