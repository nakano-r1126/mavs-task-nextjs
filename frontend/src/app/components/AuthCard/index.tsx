import type { ReactNode } from "react";
import { NotebookPenIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * サインイン・ユーザー登録の外枠。画面の中央にアプリ名とカードを置く
 */
export default function AuthCard({
	title,
	description,
	children,
	footer,
}: {
	title: string;
	description: string;
	children: ReactNode;
	footer: ReactNode;
}) {
	return (
		<div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-muted/40 p-4">
			<p className="flex items-center gap-2 text-lg font-semibold">
				<NotebookPenIcon className="size-5" />
				メモアプリ
			</p>
			<Card className="w-full max-w-sm">
				<CardHeader>
					<CardTitle className="text-xl">{title}</CardTitle>
					<CardDescription>{description}</CardDescription>
				</CardHeader>
				<CardContent>{children}</CardContent>
				<CardFooter className="justify-center text-sm text-muted-foreground">{footer}</CardFooter>
			</Card>
		</div>
	);
}
