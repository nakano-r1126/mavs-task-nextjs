"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useApi } from "@/app/hooks/useApi";
import type { Article, ArticleInput } from "@/app/types/Article";
import type { ApiError } from "@/app/types/ApiError";
import styles from "./memoForm.module.css";

const errorMessage = "エラーが発生しました。時間をおいてもう一度お試しください";

// 編集画面の状態：読み込み中・表示できる・メモが見つからない
type LoadState = "loading" | "ready" | "notFound";

/**
 * メモの追加・編集のフォーム
 * memoId がなければ追加（POST /articles）、あれば編集（GET で取得して PUT /articles/:id）
 */
export default function MemoForm({ memoId }: { memoId?: number }) {
	const router = useRouter();
	const api = useApi();
	const isEdit = memoId !== undefined;
	const [loadState, setLoadState] = useState<LoadState>(isEdit ? "loading" : "ready");
	const [error, setError] = useState("");
	const {
		register,
		handleSubmit,
		reset,
		setError: setFieldError,
		formState: { errors, isSubmitting },
	} = useForm<ArticleInput>({ defaultValues: { title: "", content: "" } });

	// 編集のときは、メモを取得して入力欄に入れる
	useEffect(() => {
		if (memoId === undefined) return;
		// URL の id が数値でないときは、存在しないメモと同じ扱いにする
		if (!Number.isInteger(memoId) || memoId <= 0) {
			setLoadState("notFound");
			return;
		}
		api(`/articles/${memoId}`)
			.then(async (response) => {
				if (response.status === 401) return;
				// 自分のメモでない・存在しないメモは、どちらも 404（他人のメモがあるかは分からない）
				if (response.status === 404 || response.status === 400) {
					setLoadState("notFound");
					return;
				}
				if (!response.ok) throw new Error();
				const memo: Article = await response.json();
				reset({ title: memo.title, content: memo.content });
				setLoadState("ready");
			})
			.catch(() => setError(errorMessage));
	}, [api, memoId, reset]);

	const onSubmit = handleSubmit(async (input) => {
		setError("");
		try {
			const response = await api(isEdit ? `/articles/${memoId}` : "/articles", {
				method: isEdit ? "PUT" : "POST",
				body: JSON.stringify({ title: input.title, content: input.content }),
			});
			if (response.status === 401) return;
			if (response.status === 404) {
				// 編集中に、別の画面で消されたとき
				setLoadState("notFound");
				return;
			}
			if (response.status === 400) {
				// 入力チェックのエラーを、該当する入力欄の下に出す（path は "body.title" の形）
				const data: ApiError = await response.json();
				for (const issue of data.issues ?? []) {
					if (issue.path === "body.title") setFieldError("title", { message: issue.message });
					else if (issue.path === "body.content") setFieldError("content", { message: issue.message });
					else setError(issue.message);
				}
				return;
			}
			if (!response.ok) throw new Error();
			router.push("/memos");
		} catch {
			setError(errorMessage);
		}
	});

	if (loadState === "notFound") {
		return (
			<div className={styles.memoForm}>
				<p className={styles.memoForm_error}>メモが見つかりません</p>
				<Link className={styles.memoForm_link} href="/memos">
					メモ一覧へ戻る
				</Link>
			</div>
		);
	}

	return (
		<div className={styles.memoForm}>
			<h2 className={styles.memoForm_heading}>{isEdit ? "メモの編集" : "メモの追加"}</h2>

			{error && <p className={styles.memoForm_error}>{error}</p>}

			{loadState === "loading" && !error ? (
				<p>読み込み中…</p>
			) : (
				<form onSubmit={onSubmit} noValidate>
					<label className={styles.memoForm_label} htmlFor="title">
						タイトル
					</label>
					{/* チェックの内容と文言は、API のスキーマ（CreateArticleBody / UpdateArticleBody）と同じにする */}
					<input
						id="title"
						className={styles.memoForm_input}
						{...register("title", {
							validate: (value) => value.trim().length > 0 || "タイトルを入力してください",
							maxLength: { value: 255, message: "タイトルは 255 文字以内で入力してください" },
						})}
					/>
					{errors.title && <p className={styles.memoForm_fieldError}>{errors.title.message}</p>}

					<label className={styles.memoForm_label} htmlFor="content">
						本文
					</label>
					<textarea id="content" className={styles.memoForm_textarea} rows={12} {...register("content")} />
					{errors.content && <p className={styles.memoForm_fieldError}>{errors.content.message}</p>}

					<div className={styles.memoForm_buttons}>
						<Link className={styles.memoForm_cancelButton} href="/memos">
							キャンセル
						</Link>
						{/* 送信中は押せなくして、二重に保存されないようにする */}
						<button className={styles.memoForm_saveButton} type="submit" disabled={isSubmitting}>
							{isSubmitting ? "保存中…" : "保存"}
						</button>
					</div>
				</form>
			)}
		</div>
	);
}
