import { getStudentAccount } from "@/features/fees/queries";
import { apiHandler } from "@/lib/api";
import { ForbiddenError } from "@/lib/errors";

/** GET /api/me/fees : the signed-in student's own account. The id comes from the session only. */
export const GET = apiHandler("STUDENT", async (_request, { session }) => {
  if (!session.studentId) throw new ForbiddenError();
  return getStudentAccount(session.studentId, { includeVoided: false });
});
