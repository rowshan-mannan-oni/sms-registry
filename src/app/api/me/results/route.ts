import { getMyResults } from "@/features/results/queries";
import { apiHandler } from "@/lib/api";
import { ForbiddenError } from "@/lib/errors";

/** GET /api/me/results : published marks only, and how many are withheld (never why). */
export const GET = apiHandler("STUDENT", async (_request, { session }) => {
  if (!session.studentId) throw new ForbiddenError();
  return getMyResults(session.studentId);
});
