import { useCallback } from "react";
import { apiFetch } from "@/app/lib/api";
import { useLoginData } from "@/app/hooks/useLoginData";

/**
 * ログインが必要な API を呼ぶ
 * 401（ログインしていない・有効期限が切れた）が返ったら、画面のログイン情報を消す
 * サインイン画面へは、ログインが必要な画面の useRequireLogin が移す（移動する場所を 1 か所にするため）
 * どの画面でも 401 の扱いを同じにするため、画面からは apiFetch ではなくこれを使う
 */
export const useApi = () => {
	const { expire } = useLoginData();

	return useCallback(
		async (path: string, init?: RequestInit) => {
			const response = await apiFetch(path, init);
			if (response.status === 401) expire();
			return response;
		},
		[expire],
	);
};
