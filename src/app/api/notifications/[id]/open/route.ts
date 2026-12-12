import { openNotification } from "@/features/notifications/service";
import { apiHandler } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";

/**
 * GET /api/notifications/:id/open : marks the notification read and goes to its page (303).
 * The link is worked out from its kind, never taken from the request. 404 if not yours.
 */
export const GET = apiHandler<{ id: string }>("SIGNED_IN", async (request, { params, session }) => {
  const href = await openNotification(session, params.id);
  if (!href) throw new NotFoundError("This notification doesn't exist.");
  return Response.redirect(new URL(href, request.url), 303);
});
