"use client";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SignupRequest, SignupResponse } from "@/app/types/Signup";
import type { ApiError } from "@/app/types/ApiError";
import { useLoginData } from "@/app/hooks/useLoginData";
import { apiFetch } from "@/app/lib/api";
// 見た目はサインイン画面と同じにする
import styles from "../LoginForm/loginForm.module.css";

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
		<div className={styles.loginForm}>
			<h2 className={styles.loginForm_heading}>ユーザー登録</h2>

			<form onSubmit={onSubmit} noValidate>
				{/* チェックの内容と文言は、API のスキーマ（CreateUserBody）と同じにする */}
				<label className={styles.loginForm_label} htmlFor="name">
					ユーザー名
				</label>
				<input
					id="name"
					type="text"
					autoComplete="username"
					className={styles.loginForm_input}
					{...register("name", {
						validate: (value) => {
							const name = value.trim();
							if (!name) return "ユーザー名を入力してください";
							if (name.length > 50) return "ユーザー名は 50 文字以内で入力してください";
							return true;
						},
					})}
				/>
				{errors.name && <p className={styles.loginForm_fieldError}>{errors.name.message}</p>}

				<label className={styles.loginForm_label} htmlFor="email">
					メールアドレス
				</label>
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
						maxLength: { value: 255, message: "メールアドレスは 255 文字以内で入力してください" },
					})}
				/>
				{errors.email && <p className={styles.loginForm_fieldError}>{errors.email.message}</p>}

				<label className={styles.loginForm_label} htmlFor="password">
					パスワード（8 文字以上）
				</label>
				<input
					id="password"
					type="password"
					autoComplete="new-password"
					className={styles.loginForm_input}
					{...register("password", {
						// minLength は空のときはチェックしないので、空も同じ文言でエラーにする
						required: "パスワードは 8 文字以上で入力してください",
						minLength: { value: 8, message: "パスワードは 8 文字以上で入力してください" },
						// bcrypt は先頭の 72 バイトしか使わないので、API と同じくバイト数で数える
						validate: (value) =>
							new TextEncoder().encode(value).length <= 72 ||
							"パスワードは 72 バイト以内（半角なら 72 文字以内）で入力してください",
					})}
				/>
				{errors.password && <p className={styles.loginForm_fieldError}>{errors.password.message}</p>}

				<label className={styles.loginForm_label} htmlFor="passwordConfirm">
					パスワード（確認）
				</label>
				<input
					id="passwordConfirm"
					type="password"
					autoComplete="new-password"
					className={styles.loginForm_input}
					{...register("passwordConfirm", {
						validate: (value) => value === getValues("password") || "パスワードが一致しません",
					})}
				/>
				{errors.passwordConfirm && (
					<p className={styles.loginForm_fieldError}>{errors.passwordConfirm.message}</p>
				)}

				{error && <p className={styles.loginForm_error}>{error}</p>}

				{/* 送信中は押せなくして、二重に送らないようにする */}
				<button className={styles.loginForm_button} type="submit" disabled={isSubmitting}>
					{isSubmitting ? "登録中…" : "登録する"}
				</button>
			</form>

			<p className={styles.loginForm_switch}>
				アカウントをお持ちの方は <Link href="/signin">サインイン</Link>
			</p>
		</div>
	);
}
