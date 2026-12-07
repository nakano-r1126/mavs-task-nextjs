"use client";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SignupRequest, SignupResponse } from "@/app/types/Signup";
import type { ApiError } from "@/app/types/ApiError";
import { useLoginData } from "@/app/hooks/useLoginData";
import { apiFetch } from "@/app/lib/api";
import { emailRules, nameRules, passwordRules } from "@/app/lib/userRules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AuthCard from "@/app/components/AuthCard";
import FormField from "@/app/components/FormField";

const errorMessage = "エラーが発生しました。時間をおいてもう一度お試しください";

// 確認用のパスワードは画面だけで使い、API には送らない
type SignupFormValues = SignupRequest & { passwordConfirm: string };

// API の issues の path（"body.name" の形）から、入力欄の名前を取り出す
const fieldOf = (path: string) => {
	if (path === "body.name") return "name";
	if (path === "body.email") return "email";
	if (path === "body.password") return "password";
	return undefined;
};

export default function SignupForm() {
	const router = useRouter();
	const { loginData, setLoginData, checking } = useLoginData();
	const [error, setError] = useState("");
	const {
		register,
		handleSubmit,
		getValues,
		setError: setFieldError,
		formState: { errors, isSubmitting },
	} = useForm<SignupFormValues>({
		defaultValues: { name: "", email: "", password: "", passwordConfirm: "" },
	});

	// ログインしているのに開いたときは、メモ一覧へ移動する
	useEffect(() => {
		if (!checking && loginData) router.replace("/memos");
	}, [checking, loginData, router]);

	const onSubmit = handleSubmit(async ({ name, email, password }) => {
		setError("");
		try {
			const response = await apiFetch("/users", {
				method: "POST",
				body: JSON.stringify({ name, email, password }),
			});
			if (response.status === 409) {
				const data: ApiError = await response.json();
				setFieldError("email", { message: data.message });
				return;
			}
			if (response.status === 400) {
				// 入力チェックのエラーを、該当する入力欄の下に出す
				const data: ApiError = await response.json();
				for (const issue of data.issues ?? []) {
					const field = fieldOf(issue.path);
					if (field) setFieldError(field, { message: issue.message });
					else setError(issue.message);
				}
				return;
			}
			if (!response.ok) throw new Error();
			// サインインと同じく、トークンは Cookie でブラウザに保存される。そのままログインした状態にする
			const data: SignupResponse = await response.json();
			setLoginData(data);
			router.push("/memos");
		} catch {
			setError(errorMessage);
		}
	});

	return (
		<AuthCard
			title="ユーザー登録"
			description="登録すると、そのままメモを書き始められます"
			footer={
				<p>
					アカウントをお持ちの方は{" "}
					<Link href="/signin" className="font-medium text-foreground underline underline-offset-4">
						サインイン
					</Link>
				</p>
			}
		>
			<form onSubmit={onSubmit} noValidate className="grid gap-4">
				{/* チェックの内容と文言は、API のスキーマ（CreateUserBody）と同じにする（lib/userRules.ts。設定ページと共通） */}
				<FormField id="name" label="ユーザー名" error={errors.name?.message}>
					<Input
						id="name"
						type="text"
						autoComplete="username"
						aria-invalid={errors.name ? true : undefined}
						{...register("name", nameRules)}
					/>
				</FormField>

				<FormField id="email" label="メールアドレス" error={errors.email?.message}>
					<Input
						id="email"
						type="email"
						autoComplete="email"
						placeholder="sample@test.com"
						aria-invalid={errors.email ? true : undefined}
						{...register("email", emailRules)}
					/>
				</FormField>

				<FormField id="password" label="パスワード（8 文字以上）" error={errors.password?.message}>
					<Input
						id="password"
						type="password"
						autoComplete="new-password"
						aria-invalid={errors.password ? true : undefined}
						{...register("password", passwordRules)}
					/>
				</FormField>

				<FormField id="passwordConfirm" label="パスワード（確認）" error={errors.passwordConfirm?.message}>
					<Input
						id="passwordConfirm"
						type="password"
						autoComplete="new-password"
						aria-invalid={errors.passwordConfirm ? true : undefined}
						{...register("passwordConfirm", {
							validate: (value) => value === getValues("password") || "パスワードが一致しません",
						})}
					/>
				</FormField>

				{error && (
					<p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
						{error}
					</p>
				)}

				{/* 送信中は押せなくして、二重に送らないようにする */}
				<Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
					{isSubmitting ? "登録中…" : "登録する"}
				</Button>
			</form>
		</AuthCard>
	);
}
