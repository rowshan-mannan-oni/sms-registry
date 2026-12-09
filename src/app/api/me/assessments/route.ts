import { listStudentAssessments } from "@/features/assessments/queries";
import { apiHandler } from "@/lib/api";
import { ForbiddenError } from "@/lib/errors";

/** GET /api/me/assessments : the signed-in student's assessments and their submissions. */
export const GET = apiHandler("STUDENT", async (_request, { session }) => {
  if (!session.studentId) throw new ForbiddenError();
  return (await listStudentAssessments(session.studentId)).assessments;
});
