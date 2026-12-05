"use client";
import { useForm } from "react-hook-form";
import { LoginRequest } from "@/app/types/Login/LoginReqest";
import { LoginResponse } from "@/app/types/Login/LoginResponse";
import { useLoginData } from "@/app/hooks/useLoginData";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/app/lib/api";
import styles from "./loginForm.module.css";

export default function LoginForm() {
	const router = useRouter();
	const { setLoginData } = useLoginData();
	const {
		register,
		handleSubmit,
		formState: { errors },
		reset,
	} = useForm<LoginRequest>();
	const onSubmit = handleSubmit(async (request: LoginRequest) => {
		const response = await apiFetch("/auth/signin", {
			method: "POST",
			body: JSON.stringify({
				email: request.email,
				password: request.password,
			}),
		});
		// メールアドレス・パスワードが違うと 401、入力の形式が違うと 400 が返る
		if (!response.ok) {
			reset();
			return;
		}
		// トークンは Cookie でブラウザに保存される。画面にはログインしたユーザーだけを持つ
		const data: LoginResponse = await response.json();
		setLoginData(data);
		router.push("/");
	});
	return (
		<form onSubmit={onSubmit}>
			<input className={styles.loginForm_input} {...register("email")} />
			<input
				className={styles.loginForm_input}
				{...register("password")}
				type="password"
			/>
			<button>送信</button>
		</form>
	);
}
