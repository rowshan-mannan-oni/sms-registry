"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { type Attachment, AttachmentList } from "./attachment-list";
import { UploadForm } from "./upload-form";

type Props = { assessmentId: string; files: Attachment[]; max: number; published: boolean };

/** Files for the brief. Each is added or removed straight away, separately from Save. */
export function AttachmentsEditor({ assessmentId, files, max, published }: Props) {
  const router = useRouter();
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(file: Attachment) {
    setRemoving(file.id);
    setError(null);
    const result = await apiRequest(
      "DELETE",
      `/api/assessments/${assessmentId}/attachments/${file.id}`,
    );
    setRemoving(null);
    if (!result.ok) setError(result.error.message);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {files.length > 0 && (
        <AttachmentList
          files={files}
          action={(file) => (
            <Button
              type="button"
              variant="outline"
              disabled={removing === file.id}
              onClick={() => remove(file)}
              aria-label={`Remove ${file.fileName}`}
            >
              {removing === file.id ? "Removing…" : "Remove"}
            </Button>
          )}
        />
      )}
      {error && (
        <p role="alert" className="text-red-ink text-[14px]">
          {error}
        </p>
      )}
      {files.length < max ? (
        <UploadForm
          url={`/api/assessments/${assessmentId}/attachments`}
          label="Add a file"
          submitLabel="Add file"
          hint={`PDF or Word (.docx), up to 4 MB, up to ${max} files. ${
            published
              ? "Students can download it straight away."
              : "Students see it once you publish."
          }`}
        />
      ) : (
        <p className="text-muted-ink text-[14px]">
          This brief has {max} files, the most it can have. Remove one to add another.
        </p>
      )}
    </div>
  );
}
