import { useCallback, useEffect, useRef, useState } from "react";

// 保存の状態（画面の右上に出す）
export type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * 入力が止まってから自動で保存する（デバウンス）
 * - schedule(value)：入力のたびに呼ぶ。delay ミリ秒、次の入力がなければ保存する
 * - flush()：待たずに今すぐ保存する（別のメモへ移るとき・画面を閉じるとき）
 * - 保存は 1 つずつ順番に行う。保存中に入力されたら、終わってから最新の内容をもう一度保存する（古い内容で上書きしない）
 * @param save 保存する関数。成功したら true
 */
export const useAutoSave = <T>(save: (value: T) => Promise<boolean>, delay = 800) => {
	const [status, setStatus] = useState<SaveStatus>("idle");
	// まだ保存していない最新の内容（なければ undefined）
	const pending = useRef<{ value: T } | undefined>(undefined);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	// 保存中の処理（同時に 2 つ保存しないため）
	const running = useRef<Promise<void> | undefined>(undefined);
	// save は描画のたびに作り直されるので、最新のものを ref で持つ（schedule や flush を作り直さないため）
	const saveRef = useRef(save);
	saveRef.current = save;

	const flush = useCallback((): Promise<void> => {
		clearTimeout(timer.current);
		// 保存中なら、その処理が終わるときに残りも保存する
		if (running.current) return running.current;
		// 保存するものがなければ何もしない（状態も変えない）
		if (!pending.current) return Promise.resolve();
		running.current = (async () => {
			let failed = false;
			while (pending.current) {
				const { value } = pending.current;
				pending.current = undefined;
				setStatus("saving");
				failed = !(await saveRef.current(value).catch(() => false));
			}
			setStatus(failed ? "error" : "saved");
			running.current = undefined;
		})();
		return running.current;
	}, []);

	const schedule = useCallback(
		(value: T) => {
			pending.current = { value };
			clearTimeout(timer.current);
			timer.current = setTimeout(flush, delay);
		},
		[delay, flush],
	);

	useEffect(() => {
		// 保存していない内容があるのに画面を閉じようとしたら、ブラウザの確認を出し、すぐに保存する
		const onBeforeUnload = (event: BeforeUnloadEvent) => {
			if (!pending.current && !running.current) return;
			event.preventDefault();
			void flush();
		};
		window.addEventListener("beforeunload", onBeforeUnload);
		return () => {
			window.removeEventListener("beforeunload", onBeforeUnload);
			// 別のメモへ移るなど、このエディターがなくなるときは、残っている内容を保存する
			void flush();
		};
	}, [flush]);

	return { status, schedule, flush };
};
