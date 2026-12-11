import { addAttachment } from "@/features/assessments/service";
import { apiHandler, created, parseUpload } from "@/lib/api";
import { MAX_UPLOAD_BYTES } from "@/lib/config";

/** POST /api/assessments/:id/attachments : add a PDF or Word file to the brief (field "file"). */
export const POST = apiHandler<{ id: string }>("ACADEMIC", async (request, { params }) => {
  const upload = await parseUpload(request, { field: "file", maxBytes: MAX_UPLOAD_BYTES });
  return created(await addAttachment(params.id, upload));
});
