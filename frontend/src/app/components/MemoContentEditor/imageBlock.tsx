"use client";
import { type ChangeEvent, useRef, useState } from "react";
import Image from "next/image";
import { ImageIcon, ImageOffIcon } from "lucide-react";
import { createReactBlockSpec } from "@blocknote/react";
import { useApi } from "@/app/hooks/useApi";
import { IMAGE_TYPES, imageUrl, isImageId, uploadImage } from "@/app/lib/image";
import { Button } from "@/components/ui/button";

// 画像を選ぶ欄（「/」のメニューから、まだ画像を選んでいないブロックを作ったとき）
function ImagePicker({ onUploaded }: { onUploaded: (imageId: string) => void }) {
	const api = useApi();
	const inputRef = useRef<HTMLInputElement>(null);
	const [uploading, setUploading] = useState(false);
	const [error, setError] = useState("");

	const choose = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;
		setUploading(true);
		setError("");
		try {
			onUploaded(await uploadImage(api, file));
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : "画像を上げられませんでした");
		} finally {
			setUploading(false);
		}
	};

	return (
		<div className="grid gap-2 rounded-xl border bg-muted/40 p-3">
			<div className="flex items-center gap-2">
				<ImageIcon className="size-4 text-muted-foreground" />
				<span className="text-sm font-medium">画像</span>
				<Button type="button" size="sm" className="ml-auto" disabled={uploading} onClick={() => inputRef.current?.click()}>
					{uploading ? "上げています…" : "画像を選ぶ"}
				</Button>
				<input
					ref={inputRef}
					type="file"
					accept={IMAGE_TYPES.join(",")}
					aria-label="貼る画像"
					className="hidden"
					onChange={choose}
				/>
			</div>
			<p className="text-xs text-muted-foreground">PNG・JPEG・GIF・WebP（5MB まで）。スクリーンショットは、空の行に ⌘V で貼っても入ります</p>
			{error && <p className="text-xs text-destructive">{error}</p>}
		</div>
	);
}

// 上げた画像。読めなかったとき（消えた・他人の画像の ID など）は、その旨を出す
function MemoImage({ imageId }: { imageId: string }) {
	const [failed, setFailed] = useState(false);

	if (failed) {
		return (
			<p className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm text-muted-foreground">
				<ImageOffIcon className="size-4" />
				画像を表示できません
			</p>
		);
	}
	return (
		// 大きさが分からないので、横幅いっぱいまでを上限に、元の比率のまま出す
		// API（画像の持ち主の確認・Cookie）を通した画像なので、next/image の縮小（最適化）は使わない
		<Image
			src={imageUrl(imageId)}
			alt=""
			width={0}
			height={0}
			sizes="100vw"
			unoptimized
			onError={() => setFailed(true)}
			className="h-auto max-h-[70vh] w-auto max-w-full rounded-lg border"
		/>
	);
}

/**
 * 本文の中の画像（ブロック）
 * 保存するのは、画像の ID（UUID）だけ。表示の URL は ID から組み立てる（本文に外部の URL を入れられない）
 * ID は、保存された JSON を書き換えられても困らないよう、表示する前にも形を確かめる
 */
export const imageBlockSpec = createReactBlockSpec(
	{
		type: "memoImage",
		propSchema: {
			imageId: { default: "" },
		},
		content: "none",
	},
	{
		render: ({ block, editor }) => {
			const { imageId } = block.props;
			return (
				// 画像を選ぶ操作を、エディターの文字の入力として扱わない
				<div contentEditable={false} className="w-full py-1">
					{imageId === "" ? (
						<ImagePicker onUploaded={(id) => editor.updateBlock(block, { props: { imageId: id } })} />
					) : isImageId(imageId) ? (
						<MemoImage key={imageId} imageId={imageId} />
					) : (
						<p className="rounded-xl border px-3 py-2 text-sm text-muted-foreground">画像の ID が正しくありません</p>
					)}
				</div>
			);
		},
	},
);
