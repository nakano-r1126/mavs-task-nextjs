"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FormField from "@/app/components/FormField";
import { errorMessage } from "@/app/contexts/memos";
import { useApi } from "@/app/hooks/useApi";
import { useLoginData } from "@/app/hooks/useLoginData";
import { nameRules } from "@/app/lib/userRules";
import type { ApiError } from "@/app/types/ApiError";
import type { UpdateProfileRequest } from "@/app/types/Settings";
import type { User } from "@/app/types/User";

/**
 * 設定ページの「プロフィール」：ユーザー名を変える
 * メールアドレスはサインインに使う ID なので、表示するだけで変えられない（API も受け取らない）
 * 変えたら、画面のログイン中のユーザー（サイドバーの名前など）も書き換える
 */
export default function ProfileForm({ user }: { user: User }) {
	const api = useApi();
	const { setLoginData } = useLoginData();
	const [error, setError] = useState("");
	const {
		register,
		handleSubmit,
		reset,
		setError: setFieldError,
		formState: { errors, isSubmitting, isDirty },
	} = useForm<UpdateProfileRequest>({ defaultValues: { name: user.name } });

	const onSubmit = handleSubmit(async ({ name }) => {
		setError("");
		try {
			const response = await api("/users/me", { method: "PUT", body: JSON.stringify({ name }) });
			if (response.status === 401) return; // ログイン情報は useApi が消し、サインイン画面へは useRequireLogin が移す
			if (response.status === 400) {
				const data: ApiError = await response.json();
				for (const issue of data.issues ?? []) {
					if (issue.path === "body.name") setFieldError("name", { message: issue.message });
					else setError(issue.message);
				}
				return;
			}
			if (!response.ok) throw new Error();
			const updated: User = await response.json();
			setLoginData(updated);
			// 保存した値を「初めの値」にする（変えていない間は、保存ボタンを押せなくするため）
			reset({ name: updated.name });
			toast.success("プロフィールを保存しました");
		} catch {
			setError(errorMessage);
		}
	});

	return (
		<form onSubmit={onSubmit} noValidate className="grid gap-4">
			<FormField id="name" label="ユーザー名" error={errors.name?.message}>
				<Input
					id="name"
					type="text"
					autoComplete="username"
					aria-invalid={errors.name ? true : undefined}
					{...register("name", nameRules)}
				/>
			</FormField>

			{/* メールアドレスは表示だけ（フォームの値に入れないので、送らない） */}
			<FormField id="email" label="メールアドレス">
				<Input id="email" type="email" value={user.email} disabled readOnly aria-describedby="email-note" />
				<p id="email-note" className="text-xs text-muted-foreground">
					メールアドレスはサインインに使うため、変更できません
				</p>
			</FormField>

			{error && (
				<p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
					{error}
				</p>
			)}

			{/* 何も変えていないとき・送信中は押せなくする */}
			<Button type="submit" className="justify-self-start" disabled={!isDirty || isSubmitting}>
				{isSubmitting ? "保存中…" : "保存する"}
			</Button>
		</form>
	);
}
