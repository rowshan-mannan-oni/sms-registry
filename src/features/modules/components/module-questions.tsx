import Link from "next/link";
import { CursorPagination } from "@/components/shared/pagination";
import type { ModuleComment } from "@/features/assessments/queries";
import { formatDateTime } from "@/lib/format";

type Props = {
  comments: ModuleComment[];
  /** The assessment page a comment belongs to (its thread is there, to answer). */
  assessmentHref: (id: string) => string;
  newestHref?: string;
  olderHref?: string;
};

/** Every question on a module's assessments, newest first, each linking to its thread. */
export function ModuleQuestions({ comments, assessmentHref, newestHref, olderHref }: Props) {
  return (
    <section aria-labelledby="questions-heading" className="flex flex-col gap-3">
      <h2 id="questions-heading" className="text-lg font-semibold">
        Questions and comments
      </h2>
      {comments.length === 0 ? (
        <p className="text-muted-ink">No questions on this module yet.</p>
      ) : (
        <ol className="divide-border border-border divide-y border-y">
          {comments.map((c) => (
            <li key={c.id} className="flex flex-col gap-1 py-3">
              <Link
                href={`${assessmentHref(c.assessment.id)}#comments-heading`}
                className="text-ledger w-fit font-semibold underline-offset-4 hover:underline"
              >
                {c.assessment.title}
              </Link>
              <p className="text-[14px]">
                <span className="font-semibold">{c.author}</span>
                {c.staff && <span className="text-ledger font-semibold"> · Tutor</span>}
                <span className="text-muted-ink"> · {formatDateTime(c.createdAt)}</span>
              </p>
              <p className="max-w-[68ch] [overflow-wrap:anywhere] whitespace-pre-line">{c.body}</p>
            </li>
          ))}
        </ol>
      )}
      <CursorPagination newestHref={newestHref} olderHref={olderHref} label="Question pages" />
    </section>
  );
}
