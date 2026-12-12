import { z } from "zod";
import { requireAssessmentAccess } from "@/features/assessments/access";
import { listComments, studentAccess } from "@/features/assessments/queries";
import { commentSchema } from "@/features/assessments/schemas";
import { postComment } from "@/features/assessments/service";
import { apiHandler, created, parseBody, parseQuery } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";
import { cursorParam } from "@/lib/paging";

const query = z.object({ before: cursorParam });

/**
 * GET /api/assessments/:id/comments?before= : the 20 newest comments under the brief (shown
 * oldest first) as `{ comments, earlier }`; pass `earlier` as `before` for the page before.
 * Students who can see the assessment, its module's tutors and the Registry; anyone else 404.
 */
export const GET = apiHandler<{ id: string }>("SIGNED_IN", async (request, { params, session }) => {
  if (session.studentId) {
    if (!(await studentAccess(session.studentId, params.id))) {
      throw new NotFoundError("This assessment doesn't exist.");
    }
  } else {
    await requireAssessmentAccess(session, params.id);
  }
  return listComments(params.id, parseQuery(request, query).before);
});

/** POST /api/assessments/:id/comments : `{ body }`, plain text up to 2,000 characters. */
export const POST = apiHandler<{ id: string }>("SIGNED_IN", async (request, { params, session }) =>
  created(await postComment(session, params.id, await parseBody(request, commentSchema))),
);
