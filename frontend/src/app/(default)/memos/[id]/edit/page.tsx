"use client";
import MemoForm from "../../../../components/MemoForm";
import { useRequireLogin } from "../../../../hooks/useRequireLogin";

export default function EditMemo({ params }: { params: { id: string } }) {
	const ready = useRequireLogin();
	if (!ready) return <p>読み込み中…</p>;
	// 数値でない id（"abc" など）は NaN になり、MemoForm が「メモが見つかりません」と表示する
	return <MemoForm memoId={Number(params.id)} />;
}
