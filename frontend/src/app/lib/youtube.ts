// YouTube の動画の ID（英数字と - _ の 11 文字）。API でも同じ形を確かめる
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export const isYoutubeVideoId = (value: string) => VIDEO_ID.test(value);

// YouTube の動画のページの場所（m. はスマートフォン、music. は YouTube Music）
const WATCH_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"]);
// /shorts/ID・/embed/ID・/live/ID の形
const PATH_ID = /^\/(?:shorts|embed|live)\/([^/]+)\/?$/;

/**
 * 貼られた文字が YouTube の動画の URL なら、動画の ID を返す（違えば undefined）
 * - youtube.com/watch?v=ID、youtu.be/ID、youtube.com/shorts/ID・/embed/ID・/live/ID
 * - URL そのものは保存も、取りに行くのにも使わない。取り出した ID だけを使い、表示する URL はこちらで組み立てる
 */
export const youtubeVideoIdOf = (text: string): string | undefined => {
	let url: URL;
	try {
		url = new URL(text.trim());
	} catch {
		return undefined;
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;

	const host = url.hostname.toLowerCase();
	let id: string | null | undefined;
	if (host === "youtu.be") id = url.pathname.slice(1).replace(/\/$/, "");
	else if (WATCH_HOSTS.has(host)) id = url.pathname === "/watch" ? url.searchParams.get("v") : PATH_ID.exec(url.pathname)?.[1];

	return id && isYoutubeVideoId(id) ? id : undefined;
};

// 動画のページ（「YouTube で開く」）
export const youtubeWatchUrl = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;

// 再生のプレイヤー（Cookie を使わない youtube-nocookie.com）。▶ を押したときだけ読み込む
export const youtubeEmbedUrl = (videoId: string) => `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`;
