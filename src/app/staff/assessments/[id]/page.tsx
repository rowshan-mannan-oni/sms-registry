import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { RecordHeader } from "@/components/shared/record-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { requireStaff } from "@/features/auth/guards";
import { AssessmentStatusDialog } from "@/features/assessments/components/assessment-status-dialog";
import { ASSESSMENT_STATUS, dueWording, SUBMITTED } from "@/features/assessments/display";
import { getAssessmentDetail } from "@/features/assessments/queries";
import { ENROLMENT_STATUS } from "@/features/students/display";
import { formatDateTime, formatFileSize } from "@/lib/format";

type Props = PageProps<"/staff/assessments/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await requireStaff();
  const assessment = await getAssessmentDetail((await params).id);
  return { title: assessment?.title ?? "Assessment not found" };
}

export default async function AssessmentPage({ params }: Props) {
  const { role } = await requireStaff();
  const assessment = await getAssessmentDetail((await params).id);
  if (!assessment) notFound();

  const { submissions, missing } = assessment;
  const late = submissions.filter((s) => s.isLate).length;
  const status = ASSESSMENT_STATUS[assessment.status];
  const deadlinePassed = assessment.deadline < new Date();
  // Student records are the Registry's; academics see names only.
  const canOpen = role === "REGISTRY";

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/staff/assessments"
        className="text-ledger w-fit font-semibold underline-offset-4 hover:underline"
      >
        All assessments
      </Link>

      <RecordHeader
        number={assessment.module.code}
        name={assessment.title}
        fields={[
          { label: "Module", value: assessment.module.title },
          { label: "Programme", value: assessment.module.programme.code },
          {
            label: "Deadline (UK time)",
            value: `${formatDateTime(assessment.deadline)}${assessment.status === "OPEN" ? `, ${dueWording(assessment.deadline).toLowerCase()}` : ""}`,
          },
          { label: "Status", value: <StatusBadge tone={status.tone}>{status.label}</StatusBadge> },
        ]}
        actions={
          role === "ACADEMIC" && (
            <AssessmentStatusDialog id={assessment.id} status={assessment.status} />
          )
        }
      />

      <p className="tabular-nums">
        <strong>{submissions.length - late}</strong> on time · <strong>{late}</strong> late ·{" "}
        <strong>{missing.length}</strong> {deadlinePassed ? "missing" : "not submitted yet"}
      </p>

      <section aria-labelledby="submissions-heading" className="flex flex-col gap-3">
        <h2 id="submissions-heading" className="text-lg font-semibold">
          Submissions
        </h2>
        {submissions.length === 0 ? (
          <EmptyState title="Nothing submitted yet" />
        ) : (
          <ul className="divide-border border-border divide-y border-y">
            {submissions.map((s) => {
              const badge = s.isLate ? SUBMITTED.late : SUBMITTED.onTime;
              const inactive = s.student.status !== "ENROLLED";
              return (
                <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <StudentName id={s.student.id} name={s.student.fullName} link={canOpen} />
                    <span className="text-muted-ink text-[14px] tabular-nums">
                      {" "}
                      {s.student.studentNumber}
                      {inactive && `, ${ENROLMENT_STATUS[s.student.status].label.toLowerCase()}`}
                    </span>
                    <p className="text-[14px]">
                      <a
                        href={`/api/submissions/${s.id}/file`}
                        className="text-ledger font-semibold break-all underline-offset-4 hover:underline"
                      >
                        {s.fileName}
                      </a>
                      <span className="text-muted-ink">
                        {" "}
                        {formatFileSize(s.sizeBytes)} · {formatDateTime(s.submittedAt)}
                        {s.attemptCount > 1 && ` · version ${s.attemptCount}`}
                      </span>
                    </p>
                  </div>
                  <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="missing-heading" className="flex flex-col gap-3">
        <h2 id="missing-heading" className="text-lg font-semibold">
          {deadlinePassed ? "Missing" : "Not submitted yet"}
        </h2>
        {missing.length === 0 ? (
          <p className="text-muted-ink">Every enrolled student on the programme has submitted.</p>
        ) : (
          <ul className="divide-border border-border divide-y border-y">
            {missing.map((m) => (
              <li key={m.id} className="py-2">
                <StudentName id={m.id} name={m.fullName} link={canOpen} />
                <span className="text-muted-ink text-[14px] tabular-nums"> {m.studentNumber}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-muted-ink text-[14px]">
          Enrolled students on {assessment.module.programme.code} who joined before the deadline.
          Deferred and withdrawn students aren’t expected to submit.
        </p>
      </section>
    </div>
  );
}

function StudentName({ id, name, link }: { id: string; name: string; link: boolean }) {
  if (!link) return <span className="font-semibold">{name}</span>;
  return (
    <Link
      href={`/staff/students/${id}`}
      className="font-semibold underline-offset-4 hover:underline"
    >
      {name}
    </Link>
  );
}
