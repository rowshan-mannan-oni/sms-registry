import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDateTime } from "@/lib/format";
import { dueWording, studentAssessmentBadge } from "../display";
import type { listStudentAssessments } from "../queries";
import { decideSubmission } from "../rules";
import { UploadForm } from "./upload-form";

type Props = Awaited<ReturnType<typeof listStudentAssessments>>;

/** Each assessment: deadline, what the student has handed in, and upload if it's allowed now. */
export function StudentAssessments({ student, assessments }: Props) {
  if (assessments.length === 0) return <EmptyState title="No assessments yet" />;
  const now = new Date();

  return (
    <ul className="divide-border border-border divide-y border-y">
      {assessments.map((a) => {
        const badge = studentAssessmentBadge(a, student.status === "ENROLLED", now);
        // The same rule the upload API applies, so the page never offers what the server refuses.
        const decision = decideSubmission({
          now,
          studentStatus: student.status,
          studentProgrammeId: student.programmeId,
          assessment: { ...a, programmeId: a.module.programmeId },
          existing: a.submission,
        });

        return (
          <li key={a.id} className="flex flex-col gap-3 py-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{a.title}</p>
                <p className="text-muted-ink text-[14px]">
                  {a.module.code} {a.module.title} · Deadline {formatDateTime(a.deadline)}
                  {a.status === "OPEN" && ` (${dueWording(a.deadline, now).toLowerCase()})`}
                </p>
              </div>
              <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
            </div>

            {a.submission && (
              <p className="text-[14px]">
                <a
                  href={`/api/submissions/${a.submission.id}/file`}
                  className="text-ledger font-semibold break-all underline-offset-4 hover:underline"
                >
                  {a.submission.fileName}
                </a>
                <span className="text-muted-ink">
                  {" "}
                  submitted {formatDateTime(a.submission.submittedAt)}
                  {a.submission.attemptCount > 1 && `, version ${a.submission.attemptCount}`}
                </span>
              </p>
            )}

            {decision.allowed ? (
              <UploadForm
                assessmentId={a.id}
                isResubmission={decision.isResubmission}
                hint={
                  decision.isLate
                    ? "The deadline has passed. You can still submit, but it will be marked late, and you can’t replace it afterwards."
                    : decision.isResubmission
                      ? "A new version replaces your current file. You can do this until the deadline. PDF or Word (.docx), up to 4 MB."
                      : "PDF or Word (.docx), up to 4 MB. You can replace it until the deadline."
                }
              />
            ) : (
              // Closed and already handed in needs no explanation.
              !(a.status === "CLOSED" && a.submission) && (
                <p className="text-muted-ink text-[14px]">{decision.reason}</p>
              )
            )}
          </li>
        );
      })}
    </ul>
  );
}
