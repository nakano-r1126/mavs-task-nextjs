"use client";
import { type FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ExternalLinkIcon, PlayIcon, RotateCwIcon } from "lucide-react";
import { createReactBlockSpec } from "@blocknote/react";
import { useApi } from "@/app/hooks/useApi";
import { isYoutubeVideoId, youtubeEmbedUrl, youtubeVideoIdOf, youtubeWatchUrl } from "@/app/lib/youtube";
import type { YoutubeVideo } from "@/app/types/Youtube";
import { Button } from "@/components/ui/button";

// 取ってきた動画の情報を、画面を開いている間は覚えておく（メモを切り替えて戻るたびに取り直さないため）
const videoCache = new Map<string, YoutubeVideo>();

type LoadState =
	| { status: "loading" }
	| { status: "ready"; video: YoutubeVideo }
	| { status: "error"; message: string; retry: boolean };

// YouTube の印（赤い角丸に ▶）
const YoutubeMark = () => (
	<span className="flex size-4 items-center justify-center rounded-[4px] bg-[#ff0033] text-white">
		<PlayIcon className="size-2.5 fill-current" />
	</span>
);

// 動画の URL を入れる欄（「/」のメニューから、まだ動画を選んでいないカードを作ったとき）
function VideoUrlForm({ onSubmit }: { onSubmit: (videoId: string) => void }) {
	const [url, setUrl] = useState("");
	const [error, setError] = useState("");

	const submit = (event: FormEvent) => {
		event.preventDefault();
		const videoId = youtubeVideoIdOf(url);
		if (!videoId) {
			setError("YouTube の動画の URL を入れてください（youtube.com/watch?v=… や youtu.be/…）");
			return;
		}
		onSubmit(videoId);
	};

	return (
		<form onSubmit={submit} className="grid gap-2 rounded-xl border bg-muted/40 p-3">
			<label className="flex items-center gap-2 text-sm font-medium">
				<YoutubeMark />
				YouTube の動画の URL
			</label>
			<div className="flex gap-2">
				<input
					value={url}
					onChange={(event) => {
						setUrl(event.target.value);
						setError("");
					}}
					placeholder="https://www.youtube.com/watch?v=…"
					aria-label="YouTube の動画の URL"
					className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
				/>
				<Button type="submit" size="sm">
					入れる
				</Button>
			</div>
			{error && <p className="text-xs text-destructive">{error}</p>}
		</form>
	);
}

type CardProps = {
	videoId: string;
	// 保存されているタイトル・チャンネルの名前（検索に使う。取り直せなかったときも、これを出す）
	savedTitle: string;
	savedAuthor: string;
	// 取ってきたタイトル・チャンネルの名前を、ブロックに保存する
	onLoaded: (video: YoutubeVideo) => void;
};

/**
 * 動画のカード：タイトル・チャンネル・サムネイル。▶ を押すと、その場で再生する
 * - サムネイルは backend が代わりに取ってきたもの（data: URL）。押すまで、ブラウザは YouTube と通信しない
 * - ▶ を押したときだけ、Cookie を使わない youtube-nocookie.com のプレイヤーを読み込む
 */
function YoutubeCard({ videoId, savedTitle, savedAuthor, onLoaded }: CardProps) {
	const api = useApi();
	const [state, setState] = useState<LoadState>(() => {
		const cached = videoCache.get(videoId);
		return cached ? { status: "ready", video: cached } : { status: "loading" };
	});
	const [playing, setPlaying] = useState(false);
	const [attempt, setAttempt] = useState(0);
	// 取れたときに呼ぶ関数は、描くたびに作り直されるので、ref で最新のものを持つ（取り直す合図には入れない）
	const onLoadedRef = useRef(onLoaded);
	useEffect(() => {
		onLoadedRef.current = onLoaded;
	});

	useEffect(() => {
		const cached = videoCache.get(videoId);
		if (cached) {
			setState({ status: "ready", video: cached });
			onLoadedRef.current(cached);
			return;
		}
		let cancelled = false;
		setState({ status: "loading" });
		(async () => {
			try {
				const response = await api(`/youtube/videos/${videoId}`);
				if (cancelled) return;
				if (response.ok) {
					const video: YoutubeVideo = await response.json();
					videoCache.set(videoId, video);
					setState({ status: "ready", video });
					onLoadedRef.current(video);
				} else if (response.status === 404) {
					setState({ status: "error", message: "動画が見つかりません（非公開・削除された動画など）", retry: false });
				} else if (response.status !== 401) {
					setState({ status: "error", message: "YouTube から情報を取れませんでした", retry: true });
				}
			} catch {
				if (!cancelled) setState({ status: "error", message: "通信できませんでした", retry: true });
			}
		})();
		return () => {
			cancelled = true;
		};
		// 取るのは、動画が変わったときと「取り直す」を押したときだけ
	}, [api, videoId, attempt]);

	const video = state.status === "ready" ? state.video : undefined;
	const title = video?.title || savedTitle || "YouTube の動画";
	const author = video?.author || savedAuthor;

	return (
		<div className="w-full max-w-md overflow-hidden rounded-xl border bg-background shadow-sm">
			<div className="grid gap-0.5 px-3 py-2.5">
				<a
					href={youtubeWatchUrl(videoId)}
					target="_blank"
					rel="noopener noreferrer"
					className="line-clamp-2 text-sm font-semibold hover:underline"
				>
					{state.status === "loading" && !savedTitle ? "読み込み中…" : title}
				</a>
				{author && <span className="truncate text-xs text-muted-foreground">{author}</span>}
				<span className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
					<YoutubeMark />
					youtube.com
				</span>
				{state.status === "error" && (
					<span className="mt-1 flex items-center gap-2 text-xs text-destructive">
						{state.message}
						{state.retry && (
							<button
								type="button"
								onClick={() => setAttempt((count) => count + 1)}
								className="inline-flex items-center gap-1 rounded px-1 text-foreground hover:bg-accent"
							>
								<RotateCwIcon className="size-3" />
								取り直す
							</button>
						)}
					</span>
				)}
			</div>

			{playing ? (
				<iframe
					src={youtubeEmbedUrl(videoId)}
					title={title}
					className="aspect-video w-full"
					// 必要な機能だけを許す（再生・全画面・ピクチャーインピクチャー）
					allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
					allowFullScreen
					referrerPolicy="strict-origin-when-cross-origin"
				/>
			) : (
				<div className="group relative aspect-video w-full bg-muted">
					{video?.thumbnail && (
						// data: URL（backend が取ってきた画像）なので、next/image の縮小（最適化）は使わない
						<Image src={video.thumbnail} alt="" fill unoptimized className="object-cover" />
					)}
					<div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/10 transition group-hover:bg-black/25">
						<button
							type="button"
							aria-label={`「${title}」を再生する`}
							onClick={() => setPlaying(true)}
							className="flex size-14 items-center justify-center rounded-2xl bg-black/60 text-white backdrop-blur hover:bg-black/75"
						>
							<PlayIcon className="size-7 fill-current" />
						</button>
						<a
							href={youtubeWatchUrl(videoId)}
							target="_blank"
							rel="noopener noreferrer"
							aria-label="YouTube で開く"
							className="flex size-14 items-center justify-center rounded-2xl bg-black/60 text-white backdrop-blur hover:bg-black/75"
						>
							<ExternalLinkIcon className="size-6" />
						</a>
					</div>
				</div>
			)}
		</div>
	);
}

/**
 * 本文の中の、YouTube の動画のカード（ブロック）
 * 保存するのは、動画の ID と、取ってきたタイトル・チャンネルの名前（検索で探せるように）だけ。サムネイルは保存しない
 * 動画の ID は、保存された JSON を書き換えられても困らないよう、表示する前にも形を確かめる
 */
export const youtubeBlockSpec = createReactBlockSpec(
	{
		type: "youtube",
		propSchema: {
			videoId: { default: "" },
			title: { default: "" },
			author: { default: "" },
		},
		content: "none",
	},
	{
		render: ({ block, editor }) => {
			const { videoId, title, author } = block.props;
			return (
				// カードの中の操作（入力・ボタン）を、エディターの文字の入力として扱わない
				<div contentEditable={false} className="w-full py-1">
					{videoId === "" ? (
						<VideoUrlForm onSubmit={(id) => editor.updateBlock(block, { props: { videoId: id } })} />
					) : isYoutubeVideoId(videoId) ? (
						<YoutubeCard
							key={videoId}
							videoId={videoId}
							savedTitle={title}
							savedAuthor={author}
							onLoaded={(video) => {
								// 変わったときだけ保存する（同じ値で書き換えると、開いただけで保存が走るため）
								if (video.title !== title || video.author !== author) {
									editor.updateBlock(block, { props: { title: video.title, author: video.author } });
								}
							}}
						/>
					) : (
						<p className="rounded-xl border px-3 py-2 text-sm text-muted-foreground">動画の ID が正しくありません</p>
					)}
				</div>
			);
		},
	},
);
