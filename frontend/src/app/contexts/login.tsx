"use client";
import {
	type Dispatch,
	type ReactNode,
	type SetStateAction,
	createContext,
	useCallback,
	useEffect,
	useState,
} from "react";
import { apiFetch } from "../lib/api";
import type { User } from "../types/User";

// ログイン中のユーザー。トークンそのものは httpOnly の Cookie にあり、ここには持たない
export const LoginContext = createContext<{
	loginData: User | undefined;
	setLoginData: Dispatch<SetStateAction<User | undefined>>;
	// ページを開いたときの確認（GET /users/me）が終わるまで true
	checking: boolean;
	// 有効期限が切れてログインが外れたとき true（サインイン画面に「期限が切れました」と出すため）
	expired: boolean;
	// 有効期限が切れたことにする（API が 401 を返したときに useApi が呼ぶ）
	expire: () => void;
}>({
	loginData: undefined,
	setLoginData: () => {},
	checking: true,
	expired: false,
	expire: () => {},
});

export const LoginProvider: React.FC<{ children: ReactNode }> = ({
	children,
}) => {
	const [loginData, setLoginData] = useState<User | undefined>(undefined);
	const [checking, setChecking] = useState(true);
	const [expired, setExpired] = useState(false);

	// ページを開いたとき（再読み込み・URL を直接開く・新しいタブ）だけ、ログインしているかを API に確かめる
	// Cookie が残っていれば 200 でユーザーが返り、ログインした状態に戻る。なければ 401
	useEffect(() => {
		apiFetch("/users/me")
			.then(async (response) => {
				if (response.ok) {
					const user: User = await response.json();
					setLoginData(user);
				}
			})
			.catch(() => {
				// 通信エラーのときは、ログインしていない扱いにする
			})
			.finally(() => setChecking(false));
	}, []);

	// もう一度ログインしたら、「期限が切れた」の印を消す（次にログアウトしたときに、期限切れと出さないため）
	useEffect(() => {
		if (loginData) setExpired(false);
	}, [loginData]);

	const expire = useCallback(() => {
		setExpired(true);
		setLoginData(undefined);
	}, []);

	return (
		<LoginContext.Provider value={{ loginData, setLoginData, checking, expired, expire }}>
			{children}
		</LoginContext.Provider>
	);
};
