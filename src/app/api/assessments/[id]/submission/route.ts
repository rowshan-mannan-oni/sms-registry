import { submitWork } from "@/features/assessments/service";
import { apiHandler, created, parseUpload } from "@/lib/api";
import { MAX_UPLOAD_BYTES } from "@/lib/config";
import { ForbiddenError } from "@/lib/errors";

/** POST /api/assessments/:id/submission : the signed-in student uploads their work (field "file"). */
export const POST = apiHandler<{ id: string }>("STUDENT", async (request, { params, session }) => {
  if (!session.studentId) throw new ForbiddenError();
  const upload = await parseUpload(request, { field: "file", maxBytes: MAX_UPLOAD_BYTES });
  return created(await submitWork(session.studentId, params.id, upload));
});
