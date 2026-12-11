import { getSubmissionFile } from "@/features/assessments/queries";
import { isStaff } from "@/features/auth/rules";
import { apiHandler } from "@/lib/api";
import { downloadResponse } from "@/lib/download";
import { NotFoundError } from "@/lib/errors";
import { readStoredFile } from "@/lib/storage";

/**
 * GET /api/submissions/:id/file : download. Staff can download any submission, a
 * student only their own. Someone else's gives 404, not 403, so ids can't be probed.
 */
export const GET = apiHandler<{ id: string }>(
  "SIGNED_IN",
  async (_request, { params, session }) => {
    const file = await getSubmissionFile(params.id);
    if (!file || (!isStaff(session.role) && file.studentId !== session.studentId)) {
      throw new NotFoundError("This file doesn't exist.");
    }
    return downloadResponse(await readStoredFile(file.storageKey), file);
  },
);
