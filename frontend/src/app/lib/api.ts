// API を呼ぶ共通の関数
// トークンは httpOnly の Cookie に入っていて、フロントからは読めない。
// credentials: "include" を付けると、ブラウザが Cookie を自動で付けて送る（API は別のオリジンなので、付けないと送られない）
export const apiFetch = (path: string, init: RequestInit = {}) =>
	fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}${path}`, {
		...init,
		credentials: "include",
		headers: {
			"Content-Type": "application/json",
			...init.headers,
		},
	});
