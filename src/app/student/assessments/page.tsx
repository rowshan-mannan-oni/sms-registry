import type { Metadata } from "next";
import { StudentAssessments } from "@/features/assessments/components/student-assessments";
import { listStudentAssessments } from "@/features/assessments/queries";
import { requireStudent } from "@/features/auth/guards";

export const metadata: Metadata = { title: "My assessments" };

export default async function StudentAssessmentsPage() {
  const { studentId } = await requireStudent();
  const assessments = await listStudentAssessments(studentId);

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">My assessments</h1>
      <p className="text-muted-ink">Deadlines are UK time.</p>
      <StudentAssessments {...assessments} />
    </div>
  );
}
