import Link from "next/link";
import type { LoginGate } from "@/app/hooks/useRequireLogin";

/**
 * ログインが必要な画面で、まだ中身を出せない間の表示
 * ログインしていないと分かったときは、サインイン画面へ自動で移る。移るまでの間（または移れなかったとき）のために、リンクも出す
 */
export default function LoginGateMessage({ gate }: { gate: LoginGate }) {
	return (
		<div className="flex h-screen flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
			{gate.status === "signedOut" ? (
				<>
					<p>サインイン画面へ移動しています…</p>
					<Link href={gate.signinPath} className="text-primary underline-offset-4 hover:underline">
						移動しないときはこちら
					</Link>
				</>
			) : (
				<p>読み込み中…</p>
			)}
		</div>
	);
}
