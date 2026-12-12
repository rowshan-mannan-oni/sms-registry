import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordHeader } from "@/components/shared/record-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { ResetPasswordDialog } from "@/features/accounts/components/account-dialogs";
import { requireStaff } from "@/features/auth/guards";
import {
  FeeHoldWaiverDialog,
  LiftWithholdDialog,
  WithholdResultsDialog,
} from "@/features/results/components/release-dialogs";
import { StudentMarks } from "@/features/results/components/student-marks";
import { ResultsSummary } from "@/features/results/components/results-summary";
import { getResultsSummary, getStudentMarks } from "@/features/results/queries";
import { feeHoldApplies, WITHHOLD_FROM } from "@/features/results/rules";
import { AddChargeDialog } from "@/features/fees/components/add-charge-dialog";
import { FeeAccount } from "@/features/fees/components/fee-account";
import { RecordPaymentDialog } from "@/features/fees/components/record-payment-dialog";
import { getStudentAccount } from "@/features/fees/queries";
import { ChangeStatusDialog } from "@/features/students/components/change-status-dialog";
import { EditDetailsDialog } from "@/features/students/components/edit-details-dialog";
import { StatusHistory } from "@/features/students/components/status-history";
import { ENROLMENT_STATUS, FEE_STATUS_LABEL } from "@/features/students/display";
import { getStudentRecord } from "@/features/students/queries";
import { ageOn, allowedNextStatuses } from "@/features/students/rules";
import { todayInLondon } from "@/lib/dates";
import { formatDate, formatMoney } from "@/lib/format";

type Props = PageProps<"/staff/students/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await requireStaff("REGISTRY");
  const student = await getStudentRecord((await params).id);
  return {
    title: student ? `${student.fullName} (${student.studentNumber})` : "Student not found",
  };
}

export default async function StudentRecordPage({ params }: Props) {
  await requireStaff("REGISTRY");
  const { id } = await params;
  // Taken before reading the marks: a release refuses any mark changed after it (409).
  const seenAt = new Date().toISOString();
  const [student, account, marks] = await Promise.all([
    getStudentRecord(id),
    getStudentAccount(id, { includeVoided: true }),
    getStudentMarks(id),
  ]);
  if (!student) notFound();
  // What the student gets once they can see their results: published marks only.
  const summary = await getResultsSummary(
    id,
    marks.filter((m) => m.status === "PUBLISHED"),
  );

  const today = todayInLondon();
  const status = ENROLMENT_STATUS[student.status];
  const nextStatuses = allowedNextStatuses(student.status);
  const feeHold = feeHoldApplies(account.summary.isOverdue, student.feeHoldWaivedAt);
  const withholdable = marks.filter((m) => WITHHOLD_FROM.includes(m.status)).length;
  const withheld = marks.filter((m) => m.status === "WITHHELD").length;

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/staff/students"
        className="text-ledger w-fit font-semibold underline-offset-4 hover:underline"
      >
        All students
      </Link>

      <RecordHeader
        number={student.studentNumber}
        name={student.fullName}
        fields={[
          { label: "Programme", value: student.programme.name },
          { label: "Fee status", value: FEE_STATUS_LABEL[student.feeStatus] },
          { label: "Session", value: student.academicYear },
          { label: "Status", value: <StatusBadge tone={status.tone}>{status.label}</StatusBadge> },
        ]}
        actions={
          <>
            <EditDetailsDialog
              studentId={student.id}
              details={{
                fullName: student.fullName,
                email: student.email,
                dateOfBirth: student.dateOfBirth.toISOString().slice(0, 10),
              }}
            />
            {nextStatuses.length > 0 && (
              <ChangeStatusDialog
                studentId={student.id}
                current={student.status}
                options={nextStatuses}
              />
            )}
            <ResetPasswordDialog
              url={`/api/students/${student.id}/reset-password`}
              email={student.email}
              name={student.fullName}
            />
          </>
        }
      />

      <section aria-labelledby="details-heading" className="flex flex-col gap-3">
        <h2 id="details-heading" className="text-lg font-semibold">
          Details
        </h2>
        <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[max-content_1fr]">
          <dt className="text-muted-ink">Email</dt>
          <dd className="break-all">{student.email}</dd>
          <dt className="text-muted-ink">Date of birth</dt>
          <dd>
            {formatDate(student.dateOfBirth)} (age {ageOn(student.dateOfBirth, today)})
          </dd>
          <dt className="text-muted-ink">Enrolled</dt>
          <dd>{formatDate(student.createdAt)}</dd>
          {student.status === "COMPLETED" && (
            <>
              <dt className="text-muted-ink">Status</dt>
              <dd>Completed is final: the record can no longer change status.</dd>
            </>
          )}
        </dl>
      </section>

      <section aria-labelledby="fees-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="fees-heading" className="text-lg font-semibold">
            Fees
          </h2>
          <div className="flex flex-wrap gap-2">
            <AddChargeDialog
              studentId={student.id}
              session={student.academicYear}
              today={today.toISOString().slice(0, 10)}
            />
            <RecordPaymentDialog studentId={student.id} today={today.toISOString().slice(0, 10)} />
          </div>
        </div>
        <FeeAccount account={account} staff />
      </section>

      <section aria-labelledby="results-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="results-heading" className="text-lg font-semibold">
            Results
          </h2>
          <div className="flex flex-wrap gap-2">
            {withholdable > 0 && (
              <WithholdResultsDialog
                studentId={student.id}
                name={student.fullName}
                count={withholdable}
                seenAt={seenAt}
              />
            )}
            {withheld > 0 && (
              <LiftWithholdDialog
                studentId={student.id}
                name={student.fullName}
                count={withheld}
                seenAt={seenAt}
              />
            )}
          </div>
        </div>
        {(account.summary.isOverdue || student.feeHoldWaivedAt) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={feeHold ? "text-red-ink" : "text-muted-ink"}>
              {student.feeHoldWaivedAt
                ? `Results are shown despite overdue fees: turned on ${formatDate(student.feeHoldWaivedAt)}${student.feeHoldWaivedBy?.name ? ` by ${student.feeHoldWaivedBy.name}` : ""}.`
                : `Published results are hidden from the student while ${formatMoney(account.summary.overduePence)} of fees is overdue.`}
            </p>
            <FeeHoldWaiverDialog
              studentId={student.id}
              name={student.fullName}
              waived={student.feeHoldWaivedAt !== null}
            />
          </div>
        )}
        <StudentMarks marks={marks} feeHold={feeHold} student={student} seenAt={seenAt} />
        <h3 className="mt-2 font-semibold">Modules, from published marks</h3>
        <ResultsSummary summary={summary} />
      </section>

      <section aria-labelledby="history-heading" className="flex flex-col gap-3">
        <h2 id="history-heading" className="text-lg font-semibold">
          Status history
        </h2>
        <StatusHistory changes={student.statusChanges} />
      </section>
    </div>
  );
}
