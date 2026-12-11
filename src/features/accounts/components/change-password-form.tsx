"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MIN_PASSWORD_LENGTH } from "@/features/auth/schemas";
import { apiRequest, type ApiError } from "@/lib/api-client";

export function ChangePasswordForm({ home }: { home: string }) {
  const router = useRouter();
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const result = await apiRequest("POST", "/api/me/password", form);
    setPending(false);
    if (!result.ok) return setError(result.error);
    router.replace(home);
    router.refresh();
  }

  const errorsFor = (field: string) => error?.fields?.[field];

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <FormField
        name="currentPassword"
        label="Current or temporary password"
        errors={errorsFor("currentPassword")}
      >
        {(control) => (
          <Input {...control} type="password" autoComplete="current-password" required />
        )}
      </FormField>
      <FormField
        name="newPassword"
        label="New password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters. A few unrelated words make a strong one.`}
        errors={errorsFor("newPassword")}
      >
        {(control) => <Input {...control} type="password" autoComplete="new-password" required />}
      </FormField>
      <FormField
        name="confirmPassword"
        label="New password again"
        errors={errorsFor("confirmPassword")}
      >
        {(control) => <Input {...control} type="password" autoComplete="new-password" required />}
      </FormField>
      {error && !error.fields && (
        <p role="alert" className="text-red-ink">
          {error.message}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
