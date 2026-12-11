"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { MAX_UPLOAD_BYTES } from "@/lib/config";

type Props = { assessmentId: string; hint: string; isResubmission: boolean };

/** One file, PDF or .docx. The server checks everything again; these checks only save a wait. */
export function UploadForm({ assessmentId, hint, isResubmission }: Props) {
  const router = useRouter();
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || !file.name) return setError("Choose your file first.");
    if (file.size > MAX_UPLOAD_BYTES) {
      return setError(`The file is over the ${MAX_UPLOAD_BYTES / 1024 / 1024} MB limit.`);
    }

    setPending(true);
    setError(null);
    const result = await apiRequest(
      "POST",
      `/api/assessments/${assessmentId}/submission`,
      new FormData(form),
    );
    setPending(false);
    if (!result.ok) return setError(result.error.fields?.file?.join(" ") ?? result.error.message);
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor={id} className="font-semibold">
        {isResubmission ? "Replace your file" : "Your file"}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={id}
          name="file"
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
          aria-invalid={error ? true : undefined}
          className="file:border-input file:bg-background file:hover:bg-hover max-w-full min-w-0 text-[14px] file:mr-3 file:h-9 file:rounded-lg file:border file:px-3 file:font-semibold max-sm:file:h-11"
        />
        <Button type="submit" disabled={pending}>
          {pending ? "Uploading…" : isResubmission ? "Upload new version" : "Submit"}
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-muted-ink text-[14px]">
        {hint}
      </p>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-red-ink text-[14px]">
          {error}
        </p>
      )}
    </form>
  );
}
