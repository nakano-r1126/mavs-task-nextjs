"use client";
import { useRouter } from "next/navigation";
import styles from "./header.module.css";
import { useLoginData } from "@/app/hooks/useLoginData";
import { apiFetch } from "@/app/lib/api";

export default function Header() {
	const router = useRouter();
	const { loginData, setLoginData, checking } = useLoginData();

	// httpOnly の Cookie は JavaScript から消せないので、API に消してもらう
	const logout = async () => {
		await apiFetch("/auth/signout", { method: "POST" }).catch(() => {
			// 通信エラーでも、画面はログアウトした状態にする
		});
		setLoginData(undefined);
		router.push("/signin");
	};
	return (
		<div className={styles.header}>
			<h1 className={styles.header_logo} onClick={() => router.push("/")}>
				メモアプリ
			</h1>
			{/* ログインしているかの確認中は、サインインのボタンが一瞬出ないように何も表示しない */}
			<div className={styles.header_user} hidden={checking}>
				{loginData && <p>{loginData.email}</p>}

				{loginData ? (
					<button className={styles.header_button} onClick={logout}>
						ログアウト
					</button>
				) : (
					<button
						className={styles.header_button}
						onClick={() => router.push("/signin")}
					>
						サインイン
					</button>
				)}
			</div>
		</div>
	);
}
