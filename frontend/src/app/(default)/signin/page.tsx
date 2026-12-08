import LoginForm from "../../components/LoginForm";

// Next.js 15 から、URL のクエリ（searchParams）は Promise で渡されるので、await で取り出す
export default async function Signin({
	searchParams,
}: {
	searchParams: Promise<{ expired?: string }>;
}) {
	const { expired } = await searchParams;
	// 有効期限が切れてサインイン画面へ移動してきたときは /signin?expired=1 になる（useRequireLogin が付ける）
	return <LoginForm expired={expired === "1"} />;
}
