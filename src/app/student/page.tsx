import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordHeader } from "@/components/shared/record-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { dueWording } from "@/features/assessments/display";
import { listStudentAssessments } from "@/features/assessments/queries";
import { getMyResults } from "@/features/results/queries";
import { requireStudent } from "@/features/auth/guards";
import { accountStatus } from "@/features/fees/display";
import { getStudentAccount } from "@/features/fees/queries";
import { ENROLMENT_STATUS, FEE_STATUS_LABEL } from "@/features/students/display";
import { getStudentHeader } from "@/features/students/queries";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "My record" };

export default async function StudentOverviewPage() {
  // The id comes from the session, never from the URL (IDOR protection).
  const { studentId } = await requireStudent();
  const [student, account, { assessments }, results] = await Promise.all([
    getStudentHeader(studentId),
    getStudentAccount(studentId, { includeVoided: false }),
    listStudentAssessments(studentId),
    getMyResults(studentId),
  ]);
  if (!student) notFound();

  const status = ENROLMENT_STATUS[student.status];
  const { summary } = account;
  const fees = accountStatus(summary);
  const now = new Date();
  // Open and not handed in yet, nearest deadline first (the list is sorted by deadline).
  const toDo = assessments.filter((a) => a.status === "OPEN" && !a.submission);
  const next = toDo.find((a) => a.deadline > now) ?? toDo[0];

  return (
    <div className="flex flex-col gap-8">
      <RecordHeader
        number={student.studentNumber}
        name={student.fullName}
        fields={[
          { label: "Programme", value: student.programme.name },
          { label: "Fee status", value: FEE_STATUS_LABEL[student.feeStatus] },
          { label: "Session", value: student.academicYear },
          { label: "Status", value: <StatusBadge tone={status.tone}>{status.label}</StatusBadge> },
        ]}
      />

      <dl className="divide-border border-border divide-y border-y">
        <Summary label="Fees" href="/student/fees" link="View fees">
          <StatusBadge tone={fees.tone}>{fees.label}</StatusBadge>{" "}
          {summary.isOverdue
            ? `${formatMoney(summary.overduePence)} overdue`
            : summary.outstandingPence > 0 && `${formatMoney(summary.outstandingPence)} to pay`}
        </Summary>
        <Summary label="Assessments" href="/student/assessments" link="View assessments">
          {student.status !== "ENROLLED" || !next
            ? "Nothing to hand in."
            : `${toDo.length} to hand in. Next: ${next.title}, ${dueWording(next.deadline, now).toLowerCase()}.`}
        </Summary>
        <Summary label="Results" href="/student/results" link="View results">
          {results.withheld > 0 ? (
            <StatusBadge tone="alert">Withheld</StatusBadge>
          ) : results.published.length === 0 ? (
            "None published yet."
          ) : (
            `${results.published.length} published.`
          )}
        </Summary>
      </dl>
    </div>
  );
}

function Summary(props: { label: string; href: string; link: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6">
      <dt className="font-semibold sm:w-32">{props.label}</dt>
      <dd className="min-w-0 flex-1">{props.children}</dd>
      <dd>
        <Link
          href={props.href}
          className="text-ledger font-semibold underline-offset-4 hover:underline"
        >
          {props.link}
        </Link>
      </dd>
    </div>
  );
}
