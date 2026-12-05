"use client";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { LoginRequest } from "@/app/types/Login/LoginReqest";
import { LoginResponse } from "@/app/types/Login/LoginResponse";
import type { ApiError } from "@/app/types/ApiError";
import { useLoginData } from "@/app/hooks/useLoginData";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/app/lib/api";
import styles from "./loginForm.module.css";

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

	// ログインしているのに開いたときは、メモ一覧へ移動する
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
		<div className={styles.loginForm}>
			<h2 className={styles.loginForm_heading}>サインイン</h2>

			<form onSubmit={onSubmit} noValidate>
				<label className={styles.loginForm_label} htmlFor="email">
					メールアドレス
				</label>
				{/* チェックの内容と文言は、API のスキーマ（SigninBody）と同じにする */}
				<input
					id="email"
					type="email"
					autoComplete="email"
					className={styles.loginForm_input}
					{...register("email", {
						required: "メールアドレスの形式が正しくありません",
						pattern: {
							value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
							message: "メールアドレスの形式が正しくありません",
						},
					})}
				/>
				{errors.email && <p className={styles.loginForm_fieldError}>{errors.email.message}</p>}

				<label className={styles.loginForm_label} htmlFor="password">
					パスワード
				</label>
				<input
					id="password"
					type="password"
					autoComplete="current-password"
					className={styles.loginForm_input}
					{...register("password", { required: "パスワードを入力してください" })}
				/>
				{errors.password && <p className={styles.loginForm_fieldError}>{errors.password.message}</p>}

				{error && <p className={styles.loginForm_error}>{error}</p>}

				{/* 送信中は押せなくして、二重に送らないようにする */}
				<button className={styles.loginForm_button} type="submit" disabled={isSubmitting}>
					{isSubmitting ? "サインイン中…" : "サインイン"}
				</button>
			</form>

			<p className={styles.loginForm_switch}>
				アカウントをお持ちでない方は <Link href="/signup">ユーザー登録</Link>
			</p>
		</div>
	);
}
