import { getAttachmentFile } from "@/features/assessments/queries";
import { isStaff } from "@/features/auth/rules";
import { apiHandler } from "@/lib/api";
import { downloadResponse } from "@/lib/download";
import { NotFoundError } from "@/lib/errors";
import { readStoredFile } from "@/lib/storage";

/**
 * GET /api/attachments/:id/file : a file from a brief. Staff can download any; a student
 * only those of assessments they can see (published, their programme). 404 otherwise.
 */
export const GET = apiHandler<{ id: string }>(
  "SIGNED_IN",
  async (_request, { params, session }) => {
    const viewer = isStaff(session.role)
      ? ({ staff: true } as const)
      : session.studentId
        ? { studentId: session.studentId }
        : null;
    const file = viewer && (await getAttachmentFile(params.id, viewer));
    if (!file) throw new NotFoundError("This file doesn't exist.");
    return downloadResponse(await readStoredFile(file.storageKey), file);
  },
);
