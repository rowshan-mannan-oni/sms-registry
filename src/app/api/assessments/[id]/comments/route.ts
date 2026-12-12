import { requireAssessmentAccess } from "@/features/assessments/access";
import { listComments, studentAccess } from "@/features/assessments/queries";
import { commentSchema } from "@/features/assessments/schemas";
import { postComment } from "@/features/assessments/service";
import { apiHandler, created, parseBody } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";

/**
 * GET /api/assessments/:id/comments : the thread under the brief, oldest first. Students who
 * can see the assessment, its module's tutors and the Registry; anyone else gets 404.
 */
export const GET = apiHandler<{ id: string }>(
  "SIGNED_IN",
  async (_request, { params, session }) => {
    if (session.studentId) {
      if (!(await studentAccess(session.studentId, params.id))) {
        throw new NotFoundError("This assessment doesn't exist.");
      }
    } else {
      await requireAssessmentAccess(session, params.id);
    }
    return listComments(params.id);
  },
);

/** POST /api/assessments/:id/comments : `{ body }`, plain text up to 2,000 characters. */
export const POST = apiHandler<{ id: string }>("SIGNED_IN", async (request, { params, session }) =>
  created(await postComment(session, params.id, await parseBody(request, commentSchema))),
);
