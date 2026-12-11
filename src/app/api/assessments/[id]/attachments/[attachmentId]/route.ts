import { requireAssessmentAccess } from "@/features/assessments/access";
import { removeAttachment } from "@/features/assessments/service";
import { apiHandler } from "@/lib/api";

/** DELETE /api/assessments/:id/attachments/:attachmentId : take a file off the brief. */
export const DELETE = apiHandler<{ id: string; attachmentId: string }>(
  "ACADEMIC",
  async (_request, { params, session }) => {
    await requireAssessmentAccess(session, params.id);
    return removeAttachment(params.id, params.attachmentId);
  },
);
