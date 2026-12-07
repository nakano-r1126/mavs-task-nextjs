import type { ReactNode } from "react";
import BrandLogo from "@/app/components/BrandLogo";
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
		<div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-sidebar p-4">
			<BrandLogo className="text-lg" />
			<Card className="w-full max-w-sm shadow-md">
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
