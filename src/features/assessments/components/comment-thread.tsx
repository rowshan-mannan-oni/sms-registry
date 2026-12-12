import { CursorPagination } from "@/components/shared/pagination";
import { formatDateTime } from "@/lib/format";
import type { AssessmentCommentView } from "../queries";
import { CommentForm } from "./comment-form";

type Props = {
  assessmentId: string;
  comments: AssessmentCommentView[];
  canPost: boolean;
  /** Why they can't post, if they can't and should be told. */
  closedNote?: string;
  /** Links to the page of earlier comments, and back to the newest (set on an earlier page). */
  earlierHref?: string;
  newestHref?: string;
};

/**
 * Questions and answers under the brief, oldest first, as plain text. Everyone on the
 * assessment reads the same thread; tutors' posts are marked so answers stand out.
 */
export function CommentThread({
  assessmentId,
  comments,
  canPost,
  closedNote,
  earlierHref,
  newestHref,
}: Props) {
  return (
    <section aria-labelledby="comments-heading" className="flex flex-col gap-3">
      <h2 id="comments-heading" className="text-lg font-semibold">
        Questions and comments
      </h2>
      {comments.length === 0 ? (
        <p className="text-muted-ink">No questions yet.</p>
      ) : (
        <ol className="divide-border border-border divide-y border-y">
          {comments.map((c) => (
            <li key={c.id} className="flex flex-col gap-1 py-3">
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
      <CursorPagination newestHref={newestHref} olderHref={earlierHref} label="Comment pages" />
      {/* Posting only on the newest page, where the new comment will appear. */}
      {newestHref ? null : canPost ? (
        <CommentForm assessmentId={assessmentId} />
      ) : (
        closedNote && <p className="text-muted-ink text-[14px]">{closedNote}</p>
      )}
    </section>
  );
}
