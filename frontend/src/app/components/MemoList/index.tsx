"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useApi } from "@/app/hooks/useApi";
import { firstLine, formatDateTime } from "@/app/lib/format";
import type { Article, ListArticlesResponse } from "@/app/types/Article";
import styles from "./memoList.module.css";

const errorMessage = "エラーが発生しました。時間をおいてもう一度お試しください";

export default function MemoList() {
	const api = useApi();
	// undefined は読み込み中
	const [memos, setMemos] = useState<Article[] | undefined>(undefined);
	const [error, setError] = useState("");

	// 一覧を取得する（API が更新日時の新しい順に並べて返すので、画面では並べ替えない）
	useEffect(() => {
		api("/articles")
			.then(async (response) => {
				if (response.status === 401) return; // サインイン画面への移動は useApi に任せる
				if (!response.ok) throw new Error();
				const data: ListArticlesResponse = await response.json();
				setMemos(data.items);
			})
			.catch(() => setError(errorMessage));
	}, [api]);

	const remove = async (memo: Article) => {
		if (!window.confirm(`「${memo.title}」を削除しますか？`)) return;
		setError("");
		try {
			const response = await api(`/articles/${memo.id}`, { method: "DELETE" });
			if (response.status === 401) return;
			// 404 はすでに消えているので、成功と同じく一覧から消す
			if (!response.ok && response.status !== 404) throw new Error();
			// 一覧は取り直さず、消したメモだけを画面から消す
			setMemos((current) => current?.filter((item) => item.id !== memo.id));
		} catch {
			setError(errorMessage);
		}
	};

	return (
		<div className={styles.memoList}>
			<div className={styles.memoList_header}>
				<h2>メモ一覧</h2>
				<Link className={styles.memoList_newButton} href="/memos/new">
					+ 新規作成
				</Link>
			</div>

			{error && <p className={styles.memoList_error}>{error}</p>}

			{memos === undefined && !error && <p>読み込み中…</p>}

			{memos?.length === 0 && <p>メモがまだありません</p>}

			<ul className={styles.memoList_items}>
				{memos?.map((memo) => (
					<li key={memo.id} className={styles.memoList_item}>
						{/* メモを押すと編集へ。削除ボタンはリンクの外に置き、押しても編集へ移動しないようにする */}
						<Link className={styles.memoList_link} href={`/memos/${memo.id}/edit`}>
							<p className={styles.memoList_title}>{memo.title}</p>
							{memo.content && (
								<p className={styles.memoList_content}>{firstLine(memo.content)}</p>
							)}
							<p className={styles.memoList_date}>
								{formatDateTime(memo.updatedAt)} 更新
							</p>
						</Link>
						<button
							className={styles.memoList_deleteButton}
							type="button"
							onClick={() => remove(memo)}
						>
							削除
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}
