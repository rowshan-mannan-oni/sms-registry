import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordHeader } from "@/components/shared/record-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { dueWording } from "@/features/assessments/display";
import { listStudentAssessments } from "@/features/assessments/queries";
import { DegreeResult } from "@/features/results/components/results-summary";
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
        <Summary label="Assessments" href="/student/modules" link="View modules">
          {student.status !== "ENROLLED" || !next
            ? "Nothing to hand in."
            : `${toDo.length} to hand in. Next: ${next.title} (${next.module.code}), ${dueWording(next.deadline, now).toLowerCase()}.`}
        </Summary>
      </dl>

      <section aria-labelledby="result-heading" className="flex flex-col gap-3">
        <h2 id="result-heading" className="text-lg font-semibold">
          Overall result
        </h2>
        {results.withheld > 0 && (
          <p
            role="status"
            className="border-red-ink text-red-ink border-l-4 py-1 pl-3 font-semibold"
          >
            {results.withheld === 1 ? "One result is" : `${results.withheld} results are`} withheld.
            Contact the Registry to find out why.
          </p>
        )}
        <DegreeResult degree={results.summary.degree} />
        <p className="text-muted-ink text-[14px]">
          Module marks and your published marks are on each module’s page. The overall result
          weights modules by credits, and every module must be passed.
        </p>
      </section>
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
