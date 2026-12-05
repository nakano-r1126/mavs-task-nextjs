"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLoginData } from "@/app/hooks/useLoginData";

// トップは画面を持たない。ログインしていればメモ一覧、していなければサインイン画面へ移動する
export default function Home() {
	const router = useRouter();
	const { loginData, checking } = useLoginData();

	useEffect(() => {
		if (checking) return;
		router.replace(loginData ? "/memos" : "/signin");
	}, [checking, loginData, router]);

	return <p>読み込み中…</p>;
}
