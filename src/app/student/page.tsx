import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordHeader } from "@/components/shared/record-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { requireStudent } from "@/features/auth/guards";
import { ENROLMENT_STATUS, FEE_STATUS_LABEL } from "@/features/students/display";
import { getStudentHeader } from "@/features/students/queries";

export const metadata: Metadata = { title: "My record" };

export default async function StudentOverviewPage() {
  // The id comes from the session, never from the URL (IDOR protection).
  const { studentId } = await requireStudent();
  const student = await getStudentHeader(studentId);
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
      <p className="text-muted-ink mt-6">Your fees, coursework and results will appear here.</p>
    </>
  );
}
