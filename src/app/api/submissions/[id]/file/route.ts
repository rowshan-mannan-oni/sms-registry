import { getSubmissionFile } from "@/features/assessments/queries";
import { isStaff } from "@/features/auth/rules";
import { apiHandler } from "@/lib/api";
import { downloadResponse } from "@/lib/download";
import { NotFoundError } from "@/lib/errors";
import { readStoredFile } from "@/lib/storage";

/**
 * GET /api/submissions/:id/file : download. Registry any submission, an academic those on
 * their modules, a student only their own. Someone else's gives 404, not 403, so ids can't be probed.
 */
export const GET = apiHandler<{ id: string }>(
  "SIGNED_IN",
  async (_request, { params, session }) => {
    const staff = isStaff(session.role);
    const file = await getSubmissionFile(params.id, staff ? session : undefined);
    if (!file || (!staff && file.studentId !== session.studentId)) {
      throw new NotFoundError("This file doesn't exist.");
    }
    return downloadResponse(await readStoredFile(file.storageKey), file);
  },
);
