import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordHeader } from "@/components/shared/record-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { AttachmentList } from "@/features/assessments/components/attachment-list";
import { BriefText } from "@/features/assessments/components/brief-text";
import { HandInReceipt } from "@/features/assessments/components/hand-in-receipt";
import { ASSESSMENT_STATUS, dueWording } from "@/features/assessments/display";
import { CommentThread } from "@/features/assessments/components/comment-thread";
import { getStudentAssessment, listComments } from "@/features/assessments/queries";
import { cursorParam } from "@/lib/paging";
import { requireStudent } from "@/features/auth/guards";
import { formatDate, formatDateTime } from "@/lib/format";

type Props = PageProps<"/student/assessments/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { studentId } = await requireStudent();
  const found = await getStudentAssessment(studentId, (await params).id);
  return { title: found?.assessment.title ?? "Assessment not found" };
}

/** The brief, the tutor's files and "Your work". Only the session's own student, only published. */
export default async function StudentAssessmentPage({ params, searchParams }: Props) {
  const { studentId } = await requireStudent();
  const found = await getStudentAssessment(studentId, (await params).id);
  if (!found) notFound();
  const { student, assessment: a } = found;
  // `?comments=` holds the cursor for earlier comments (the oldest already seen).
  const commentsCursor = cursorParam.parse((await searchParams).comments);
  const thread = await listComments(a.id, commentsCursor);
  const status = ASSESSMENT_STATUS[a.status];
  // Edited after publishing: say so, so students re-read it.
  const updated = a.briefUpdatedAt && a.publishedAt && a.briefUpdatedAt > a.publishedAt;

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/student/modules/${a.module.id}`}
        className="text-ledger w-fit font-semibold underline-offset-4 hover:underline"
      >
        {a.module.code} {a.module.title}
      </Link>

      <RecordHeader
        number={a.module.code}
        name={a.title}
        fields={[
          { label: "Module", value: a.module.title },
          ...(a.weight === null ? [] : [{ label: "Weight", value: `${a.weight}% of the module` }]),
          {
            label: a.extended ? "Your extended deadline (UK time)" : "Deadline (UK time)",
            value: `${formatDateTime(a.deadline)}${a.status === "OPEN" ? `, ${dueWording(a.deadline).toLowerCase()}` : ""}`,
          },
          { label: "Status", value: <StatusBadge tone={status.tone}>{status.label}</StatusBadge> },
        ]}
      />

      {/* One column, as the whole student view: read the brief, get the files, hand in. */}
      <div className="flex flex-col gap-8">
        <section aria-labelledby="brief-heading" className="flex flex-col gap-3">
          <h2 id="brief-heading" className="text-lg font-semibold">
            The brief
          </h2>
          {a.deadlineMovedAt && (
            <p className="text-amber-ink text-[14px] font-semibold">
              Deadline moved later on {formatDate(a.deadlineMovedAt)}
            </p>
          )}
          {updated && (
            <p className="text-amber-ink text-[14px] font-semibold">
              Updated {formatDate(a.briefUpdatedAt!)}
            </p>
          )}
          <BriefText text={a.instructions} />
        </section>

        {a.attachments.length > 0 && (
          <section aria-labelledby="files-heading" className="flex flex-col gap-3">
            <h2 id="files-heading" className="text-lg font-semibold">
              Files from your tutor
            </h2>
            <AttachmentList files={a.attachments} />
          </section>
        )}

        <HandInReceipt
          assessment={{ ...a, programmeId: a.module.programmeId }}
          student={student}
          submission={a.submission}
        />

        <CommentThread
          assessmentId={a.id}
          comments={thread.comments}
          canPost={student.status === "ENROLLED"}
          earlierHref={
            thread.earlier
              ? `/student/assessments/${a.id}?comments=${thread.earlier}#comments-heading`
              : undefined
          }
          newestHref={commentsCursor && `/student/assessments/${a.id}#comments-heading`}
          closedNote="Only enrolled students can post."
        />
      </div>
    </div>
  );
}
