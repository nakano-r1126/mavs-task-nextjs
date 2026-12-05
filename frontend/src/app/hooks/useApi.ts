import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/app/lib/api";
import { useLoginData } from "@/app/hooks/useLoginData";

/**
 * ログインが必要な API を呼ぶ
 * 401（ログインしていない・有効期限が切れた）が返ったら、画面のログイン情報を消してサインイン画面へ移動する
 * どの画面でも 401 の扱いを同じにするため、画面からは apiFetch ではなくこれを使う
 */
export const useApi = () => {
	const router = useRouter();
	const { setLoginData } = useLoginData();

	return useCallback(
		async (path: string, init?: RequestInit) => {
			const response = await apiFetch(path, init);
			if (response.status === 401) {
				setLoginData(undefined);
				router.replace("/signin?expired=1");
			}
			return response;
		},
		[router, setLoginData],
	);
};
