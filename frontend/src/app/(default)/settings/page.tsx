"use client";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import LoginGateMessage from "@/app/components/LoginGateMessage";
import PasswordForm from "@/app/components/PasswordForm";
import ProfileForm from "@/app/components/ProfileForm";
import { useLoginData } from "@/app/hooks/useLoginData";
import { useRequireLogin } from "@/app/hooks/useRequireLogin";

/**
 * 設定ページ：プロフィール（ユーザー名・メールアドレス）とパスワードを変える
 * サイドバーの下のユーザーのメニューから開く。ログインしていなければサインイン画面へ
 */
export default function SettingsPage() {
	const gate = useRequireLogin();
	const { loginData } = useLoginData();

	if (gate.status !== "ready" || !loginData) return <LoginGateMessage gate={gate} />;

	return (
		<main className="min-h-screen bg-sidebar px-4 py-8">
			<div className="mx-auto grid max-w-xl gap-6">
				<div className="grid gap-2">
					<Link
						href="/memos"
						className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
					>
						<ArrowLeftIcon className="size-4" />
						メモに戻る
					</Link>
					<h1 className="text-2xl font-semibold">設定</h1>
				</div>

				<Card>
					<CardHeader>
						<CardTitle>プロフィール</CardTitle>
						<CardDescription>ユーザー名を変えられます</CardDescription>
					</CardHeader>
					<CardContent>
						<ProfileForm user={loginData} />
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle>パスワード</CardTitle>
						<CardDescription>今のパスワードを入れてから、新しいパスワードに変えます</CardDescription>
					</CardHeader>
					<CardContent>
						<PasswordForm />
					</CardContent>
				</Card>
			</div>
		</main>
	);
}
