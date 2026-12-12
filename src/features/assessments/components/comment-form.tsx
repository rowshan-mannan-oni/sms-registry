"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, type ApiError } from "@/lib/api-client";

/** Posts a comment, then reloads the thread. Plain text only. */
export function CommentForm({ assessmentId }: { assessmentId: string }) {
  const router = useRouter();
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    const result = await apiRequest("POST", `/api/assessments/${assessmentId}/comments`, {
      body: new FormData(form).get("body"),
    });
    setPending(false);
    if (!result.ok) return setError(result.error);
    setError(null);
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <FormField
        name="body"
        label="Ask a question or add a comment"
        hint="Everyone on this assessment and its tutors can read it. It can't be edited or deleted."
        errors={error?.fields?.body}
      >
        {(control) => <Textarea {...control} rows={3} maxLength={2000} required />}
      </FormField>
      {error && !error.fields && (
        <p role="alert" className="text-red-ink">
          {error.message}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Posting…" : "Post"}
      </Button>
    </form>
  );
}
