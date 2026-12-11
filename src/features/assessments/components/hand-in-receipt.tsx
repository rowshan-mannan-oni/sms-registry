import { StatusBadge } from "@/components/shared/status-badge";
import type { AssessmentStatus, EnrolmentStatus } from "@/generated/prisma/enums";
import { formatDateTime, formatFileSize } from "@/lib/format";
import { studentAssessmentBadge } from "../display";
import { decideSubmission } from "../rules";
import { UploadForm } from "./upload-form";

type Props = {
  assessment: { id: string; status: AssessmentStatus; deadline: Date; programmeId: string };
  student: { status: EnrolmentStatus; programmeId: string };
  submission: {
    id: string;
    fileName: string;
    sizeBytes: number;
    submittedAt: Date;
    isLate: boolean;
    attemptCount: number;
  } | null;
};

/**
 * "Your work", drawn as a hand-in receipt: a stub with the status, a perforation, then
 * what was received and when. Upload is offered only when the server would accept it.
 */
export function HandInReceipt({ assessment, student, submission }: Props) {
  const now = new Date();
  const badge = studentAssessmentBadge(
    { ...assessment, submission },
    student.status === "ENROLLED",
    now,
  );
  // The same rule the upload API applies, so the page never offers what the server refuses.
  const decision = decideSubmission({
    now,
    studentStatus: student.status,
    studentProgrammeId: student.programmeId,
    assessment,
    existing: submission,
  });

  return (
    <section
      aria-labelledby="your-work-heading"
      className="border-border bg-background rounded-lg border"
    >
      <div className="border-border flex items-center justify-between gap-3 border-b-2 border-dashed px-4 py-3">
        <h2 id="your-work-heading" className="font-heading text-lg font-semibold">
          Your work
        </h2>
        <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
      </div>

      <div className="flex flex-col gap-4 p-4">
        {submission ? (
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-[15px]">
            <dt className="text-muted-ink">Received</dt>
            <dd className="tabular-nums">{formatDateTime(submission.submittedAt)}</dd>
            <dt className="text-muted-ink">File</dt>
            <dd className="min-w-0">
              <a
                href={`/api/submissions/${submission.id}/file`}
                className="text-ledger font-semibold break-all underline-offset-4 hover:underline"
              >
                {submission.fileName}
              </a>
              <span className="text-muted-ink"> {formatFileSize(submission.sizeBytes)}</span>
            </dd>
            {submission.attemptCount > 1 && (
              <>
                <dt className="text-muted-ink">Version</dt>
                <dd className="tabular-nums">{submission.attemptCount}</dd>
              </>
            )}
          </dl>
        ) : (
          <p>Not handed in yet.</p>
        )}

        {decision.allowed ? (
          <UploadForm
            url={`/api/assessments/${assessment.id}/submission`}
            label={submission ? "Replace your file" : "Your file"}
            submitLabel={submission ? "Hand in new version" : "Hand in"}
            hint={
              decision.isLate
                ? "The deadline has passed. You can still hand in, but it will be marked late, and you can’t replace it afterwards."
                : submission
                  ? "A new version replaces your current file. You can do this until the deadline. PDF or Word (.docx), up to 4 MB."
                  : "PDF or Word (.docx), up to 4 MB. You can replace it until the deadline."
            }
          />
        ) : (
          // Closed and already handed in needs no explanation.
          !(assessment.status === "CLOSED" && submission) && (
            <p className="text-muted-ink text-[14px]">{decision.reason}</p>
          )
        )}
      </div>
    </section>
  );
}
