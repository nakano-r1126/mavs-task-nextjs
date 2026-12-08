import type { UploadedImage } from "@/app/types/Image";

// 画像の ID（サーバーが作る UUID）。本文の JSON に書くのはこれだけ
const IMAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isImageId = (value: string) => IMAGE_ID.test(value);

// 貼れる画像の種類と大きさ（API と同じ。API でも中身を確かめる）
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const isImageFile = (file: File) => IMAGE_TYPES.includes(file.type);

/**
 * 画像を表示する URL。ID から、いつも自分の API の URL を組み立てる（本文に URL は保存しない。外部の画像は入れられない）
 * <img> からの読み込みにも、ブラウザが Cookie を付ける（画面と API は同じサイト）。API は持ち主にだけ画像を返す
 */
export const imageUrl = (imageId: string) => `${process.env.NEXT_PUBLIC_API_BASE_URL}/images/${imageId}`;

type Api = (path: string, init?: RequestInit) => Promise<Response>;

/**
 * 画像を上げて、ID を返す。だめなら、画面に出す文を Error で投げる
 * 本文は、画像のバイト列をそのまま送る（multipart ではない）
 */
export const uploadImage = async (api: Api, file: File): Promise<string> => {
	if (!isImageFile(file)) throw new Error("PNG・JPEG・GIF・WebP の画像だけを貼れます");
	if (file.size > MAX_IMAGE_BYTES) throw new Error("画像は 5MB までです");
	const response = await api("/images", { method: "POST", body: file, headers: { "Content-Type": file.type } });
	if (response.status === 401) throw new Error("ログインの有効期限が切れました");
	if (!response.ok) {
		const body: unknown = await response.json().catch(() => undefined);
		const message =
			typeof body === "object" && body !== null && "message" in body && typeof body.message === "string"
				? body.message
				: "画像を上げられませんでした";
		throw new Error(message);
	}
	const image: UploadedImage = await response.json();
	return image.id;
};
