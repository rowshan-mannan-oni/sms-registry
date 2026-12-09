import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordHeader } from "@/components/shared/record-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { requireStudent } from "@/features/auth/guards";
import { FeeAccount } from "@/features/fees/components/fee-account";
import { getStudentAccount } from "@/features/fees/queries";
import { ENROLMENT_STATUS, FEE_STATUS_LABEL } from "@/features/students/display";
import { getStudentHeader } from "@/features/students/queries";

export const metadata: Metadata = { title: "My record" };

export default async function StudentOverviewPage() {
  // The id comes from the session, never from the URL (IDOR protection).
  const { studentId } = await requireStudent();
  const [student, account] = await Promise.all([
    getStudentHeader(studentId),
    getStudentAccount(studentId, { includeVoided: false }),
  ]);
  if (!student) notFound();

  const status = ENROLMENT_STATUS[student.status];

  return (
    <>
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
      <section aria-labelledby="fees-heading" className="mt-8 flex flex-col gap-3">
        <h2 id="fees-heading" className="text-lg font-semibold">
          My fees
        </h2>
        <FeeAccount account={account} />
        <p className="text-muted-ink text-[14px]">
          Questions about your account? Contact the Registry. Payments can take a few working days
          to appear here.
        </p>
      </section>
      <p className="text-muted-ink mt-6">Your coursework and results will appear here.</p>
    </>
  );
}
