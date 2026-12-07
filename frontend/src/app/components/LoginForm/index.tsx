"use client";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LoginRequest } from "@/app/types/Login/LoginReqest";
import { LoginResponse } from "@/app/types/Login/LoginResponse";
import type { ApiError } from "@/app/types/ApiError";
import { useLoginData } from "@/app/hooks/useLoginData";
import { apiFetch } from "@/app/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AuthCard from "@/app/components/AuthCard";
import FormField from "@/app/components/FormField";

const errorMessage = "エラーが発生しました。時間をおいてもう一度お試しください";

export default function LoginForm({ expired }: { expired: boolean }) {
	const router = useRouter();
	const { loginData, setLoginData, checking } = useLoginData();
	const [error, setError] = useState(
		expired ? "ログインの有効期限が切れました。もう一度サインインしてください" : "",
	);
	const {
		register,
		handleSubmit,
		resetField,
		setError: setFieldError,
		formState: { errors, isSubmitting },
	} = useForm<LoginRequest>({ defaultValues: { email: "", password: "" } });

	// 有効期限が切れて移ってきたときは、前の画面で出た通知（「エラーが発生しました」など）を消す
	// 期限切れで操作が失敗したのが理由なので、上の「有効期限が切れました」だけを見せる（2 つ出ると、何が起きたか分かりにくい）
	useEffect(() => {
		if (expired) toast.dismiss();
	}, [expired]);

	// ログインしているのに開いたときは、メモの画面へ移動する
	useEffect(() => {
		if (!checking && loginData) router.replace("/memos");
	}, [checking, loginData, router]);

	const onSubmit = handleSubmit(async (request: LoginRequest) => {
		setError("");
		try {
			const response = await apiFetch("/auth/signin", {
				method: "POST",
				body: JSON.stringify({
					email: request.email,
					password: request.password,
				}),
			});
			if (response.status === 401) {
				// どちらが違うかは教えない。メールアドレスは打ち直さなくてよいように残し、パスワードだけ空にする
				setError("メールアドレスまたはパスワードが違います");
				resetField("password");
				return;
			}
			if (response.status === 400) {
				// 入力チェックのエラーを、該当する入力欄の下に出す（path は "body.email" の形）
				const data: ApiError = await response.json();
				for (const issue of data.issues ?? []) {
					if (issue.path === "body.email") setFieldError("email", { message: issue.message });
					else if (issue.path === "body.password") setFieldError("password", { message: issue.message });
					else setError(issue.message);
				}
				return;
			}
			if (!response.ok) throw new Error();
			// トークンは Cookie でブラウザに保存される。画面にはログインしたユーザーだけを持つ
			const data: LoginResponse = await response.json();
			setLoginData(data);
			router.push("/memos");
		} catch {
			setError(errorMessage);
		}
	});

	return (
		<AuthCard
			title="サインイン"
			description="メールアドレスとパスワードを入力してください"
			footer={
				<p>
					アカウントをお持ちでない方は{" "}
					<Link href="/signup" className="font-medium text-foreground underline underline-offset-4">
						ユーザー登録
					</Link>
				</p>
			}
		>
			<form onSubmit={onSubmit} noValidate className="grid gap-4">
				{/* チェックの内容と文言は、API のスキーマ（SigninBody）と同じにする */}
				<FormField id="email" label="メールアドレス" error={errors.email?.message}>
					<Input
						id="email"
						type="email"
						autoComplete="email"
						placeholder="sample@test.com"
						aria-invalid={errors.email ? true : undefined}
						{...register("email", {
							required: "メールアドレスの形式が正しくありません",
							pattern: {
								value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
								message: "メールアドレスの形式が正しくありません",
							},
						})}
					/>
				</FormField>

				<FormField id="password" label="パスワード" error={errors.password?.message}>
					<Input
						id="password"
						type="password"
						autoComplete="current-password"
						aria-invalid={errors.password ? true : undefined}
						{...register("password", { required: "パスワードを入力してください" })}
					/>
				</FormField>

				{error && (
					<p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
						{error}
					</p>
				)}

				{/* 送信中は押せなくして、二重に送らないようにする */}
				<Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
					{isSubmitting ? "サインイン中…" : "サインイン"}
				</Button>
			</form>
		</AuthCard>
	);
}
