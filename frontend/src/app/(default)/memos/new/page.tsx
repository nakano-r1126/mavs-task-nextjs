"use client";
import MemoForm from "../../../components/MemoForm";
import { useRequireLogin } from "../../../hooks/useRequireLogin";

export default function NewMemo() {
	const ready = useRequireLogin();
	if (!ready) return <p>読み込み中…</p>;
	return <MemoForm />;
}
