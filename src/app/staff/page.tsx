import type { Metadata } from "next";
import { requireStaff } from "@/features/auth/guards";
import { ENROLMENT_STATUS } from "@/features/students/display";
import { countStudentsByStatus } from "@/features/students/queries";
import { academicYearFor } from "@/features/students/rules";
import type { EnrolmentStatus } from "@/generated/prisma/enums";
import { todayInLondon } from "@/lib/dates";
import { formatList, formatLongDate } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

const ORDER: EnrolmentStatus[] = ["ENROLLED", "DEFERRED", "WITHDRAWN", "COMPLETED"];

export default async function StaffDashboardPage() {
  await requireStaff();
  const session = academicYearFor(todayInLondon());
  const counts = await countStudentsByStatus(session);

  const parts = ORDER.filter((status) => counts[status]).map(
    (status) => `${counts[status]} ${ENROLMENT_STATUS[status].label.toLowerCase()}`,
  );

  return (
    <>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="text-muted-ink mt-1">Today, {formatLongDate(new Date())}</p>
      <p className="mt-6">
        {parts.length > 0
          ? `${formatList(parts)} in ${session}.`
          : `No students are enrolled in ${session} yet.`}
      </p>
    </>
  );
}
