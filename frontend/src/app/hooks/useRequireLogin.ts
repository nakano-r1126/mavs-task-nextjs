import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLoginData } from "@/app/hooks/useLoginData";

/**
 * ログインが必要な画面で使う
 * ログインしていなければ（ページを開いたときの確認で分かった・途中で期限が切れた・ログアウトした）サインイン画面へ移動する
 * サインイン画面への移動は、ここ 1 か所だけで行う
 * （前は 401 のときに useApi も移動していて、2 つの移動がぶつかり、「期限が切れました」が出なかったり、移らずに止まったりした）
 * 確認中は判断しない（ログインしているのに、一瞬サインイン画面へ飛ばされないように）
 * @returns 画面の状態。ready：表示してよい、checking：確認中、signedOut：ログインしていない（サインイン画面へ移動中）
 */
export type LoginGate = { status: "checking" | "signedOut" | "ready"; signinPath: string };

export const useRequireLogin = (): LoginGate => {
	const router = useRouter();
	const { loginData, checking, expired } = useLoginData();
	const signedOut = !checking && !loginData;
	const signinPath = expired ? "/signin?expired=1" : "/signin";

	useEffect(() => {
		if (signedOut) router.replace(signinPath);
	}, [signedOut, signinPath, router]);

	if (checking) return { status: "checking", signinPath };
	return { status: signedOut ? "signedOut" : "ready", signinPath };
};
