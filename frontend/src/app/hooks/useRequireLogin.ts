import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLoginData } from "@/app/hooks/useLoginData";

/**
 * ログインが必要な画面で使う
 * ページを開いたときの確認（GET /users/me）が終わって、ログインしていなければサインイン画面へ移動する
 * 確認中は判断しない（ログインしているのに、一瞬サインイン画面へ飛ばされないように）
 * @returns ログインしていて、画面を表示してよいとき true
 */
export const useRequireLogin = () => {
	const router = useRouter();
	const { loginData, checking } = useLoginData();

	useEffect(() => {
		if (!checking && !loginData) router.replace("/signin");
	}, [checking, loginData, router]);

	return !checking && loginData !== undefined;
};
