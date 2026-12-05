"use client";
import MemoList from "../../components/MemoList";
import { useRequireLogin } from "../../hooks/useRequireLogin";

export default function Memos() {
	const ready = useRequireLogin();
	if (!ready) return <p>読み込み中…</p>;
	return <MemoList />;
}
