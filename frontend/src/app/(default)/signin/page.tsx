import LoginForm from "../../components/LoginForm";

export default function Signin({
	searchParams,
}: {
	searchParams: { expired?: string };
}) {
	// 有効期限が切れてサインイン画面へ移動してきたときは /signin?expired=1 になる（useApi が付ける）
	return <LoginForm expired={searchParams.expired === "1"} />;
}
