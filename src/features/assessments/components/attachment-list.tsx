import type { ReactNode } from "react";
import { formatFileSize } from "@/lib/format";

export type Attachment = { id: string; fileName: string; mimeType: string; sizeBytes: number };

const KIND: Record<string, string> = { "application/pdf": "PDF" };

/** Files that come with a brief: plain rows, the name as a download link. */
export function AttachmentList({
  files,
  action,
}: {
  files: Attachment[];
  /** Something to put at the end of each row, e.g. a Remove button in the editor. */
  action?: (file: Attachment) => ReactNode;
}) {
  return (
    <ul className="divide-border border-border divide-y border-y">
      {files.map((file) => (
        <li
          key={file.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2"
        >
          <p className="min-w-0">
            <a
              href={`/api/attachments/${file.id}/file`}
              className="text-ledger font-semibold break-all underline-offset-4 hover:underline"
            >
              {file.fileName}
            </a>
            <span className="text-muted-ink text-[14px] whitespace-nowrap">
              {" "}
              {KIND[file.mimeType] ?? "Word"}, {formatFileSize(file.sizeBytes)}
            </span>
          </p>
          {action?.(file)}
        </li>
      ))}
    </ul>
  );
}
