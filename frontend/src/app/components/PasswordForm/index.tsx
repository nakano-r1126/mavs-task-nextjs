"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FormField from "@/app/components/FormField";
import { errorMessage } from "@/app/contexts/memos";
import { useApi } from "@/app/hooks/useApi";
import { passwordRules } from "@/app/lib/userRules";
import type { ApiError } from "@/app/types/ApiError";
import type { ChangePasswordRequest } from "@/app/types/Settings";

// 確認用の新しいパスワードは画面だけで使い、API には送らない
type PasswordFormValues = ChangePasswordRequest & { newPasswordConfirm: string };

const emptyValues = { currentPassword: "", newPassword: "", newPasswordConfirm: "" };

// API の issues の path から、入力欄の名前を取り出す
const fieldOf = (path: string) => {
	if (path === "body.currentPassword") return "currentPassword";
	if (path === "body.newPassword") return "newPassword";
	return undefined;
};

/**
 * 設定ページの「パスワード」：今のパスワードを確かめてから、新しいパスワードに変える
 * 今のパスワードが違うときは 400（401 にすると、ログインが切れたと扱われてサインイン画面へ移ってしまうため）
 */
export default function PasswordForm() {
	const api = useApi();
	const [error, setError] = useState("");
	const {
		register,
		handleSubmit,
		getValues,
		reset,
		setError: setFieldError,
		formState: { errors, isSubmitting },
	} = useForm<PasswordFormValues>({ defaultValues: emptyValues });

	const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
		setError("");
		try {
			const response = await api("/users/me/password", {
				method: "PUT",
				body: JSON.stringify({ currentPassword, newPassword }),
			});
			if (response.status === 401) return; // ログイン情報は useApi が消し、サインイン画面へは useRequireLogin が移す
			if (response.status === 400) {
				const data: ApiError = await response.json();
				for (const issue of data.issues ?? []) {
					const field = fieldOf(issue.path);
					if (field) setFieldError(field, { message: issue.message });
					else setError(issue.message);
				}
				return;
			}
			if (!response.ok) throw new Error();
			// パスワードは画面に残さない
			reset(emptyValues);
			toast.success("パスワードを変更しました");
		} catch {
			setError(errorMessage);
		}
	});

	return (
		<form onSubmit={onSubmit} noValidate className="grid gap-4">
			<FormField id="currentPassword" label="今のパスワード" error={errors.currentPassword?.message}>
				<Input
					id="currentPassword"
					type="password"
					autoComplete="current-password"
					aria-invalid={errors.currentPassword ? true : undefined}
					{...register("currentPassword", { required: "今のパスワードを入力してください" })}
				/>
			</FormField>

			<FormField id="newPassword" label="新しいパスワード（8 文字以上）" error={errors.newPassword?.message}>
				<Input
					id="newPassword"
					type="password"
					autoComplete="new-password"
					aria-invalid={errors.newPassword ? true : undefined}
					{...register("newPassword", passwordRules)}
				/>
			</FormField>

			<FormField
				id="newPasswordConfirm"
				label="新しいパスワード（確認）"
				error={errors.newPasswordConfirm?.message}
			>
				<Input
					id="newPasswordConfirm"
					type="password"
					autoComplete="new-password"
					aria-invalid={errors.newPasswordConfirm ? true : undefined}
					{...register("newPasswordConfirm", {
						validate: (value) => value === getValues("newPassword") || "パスワードが一致しません",
					})}
				/>
			</FormField>

			{error && (
				<p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
					{error}
				</p>
			)}

			<Button type="submit" className="justify-self-start" disabled={isSubmitting}>
				{isSubmitting ? "変更中…" : "パスワードを変更する"}
			</Button>
		</form>
	);
}
