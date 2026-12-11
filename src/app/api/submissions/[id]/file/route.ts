import { getSubmissionFile } from "@/features/assessments/queries";
import { isStaff } from "@/features/auth/rules";
import { apiHandler } from "@/lib/api";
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
    const bytes = await readStoredFile(file.storageKey);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "content-type": file.mimeType,
        "content-length": String(bytes.length),
        // Always a download, never shown inline, and the browser mustn't guess the type.
        "content-disposition": attachment(file.fileName),
        "x-content-type-options": "nosniff",
        "cache-control": "private, no-store",
      },
    });
  },
);

/** RFC 6266: a plain-ASCII fallback name plus the exact UTF-8 name. */
function attachment(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
  // encodeURIComponent leaves ' ( ) * alone, but ' is a delimiter in filename* (O'Brien.pdf).
  const utf8 = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}
