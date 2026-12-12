import { z } from "zod";
import { listNotifications, listReminders } from "@/features/notifications/queries";
import { apiHandler, parseQuery } from "@/lib/api";
import { cursorParam } from "@/lib/paging";

const query = z.object({ before: cursorParam });

/**
 * GET /api/notifications?before= : the signed-in user's reminders (worked out now) and one
 * page of notifications, newest first, as `{ reminders, notifications, older }`. Pass
 * `older` as `before` for the next page. The Registry has none.
 */
export const GET = apiHandler("SIGNED_IN", async (request, { session }) => {
  const { before } = parseQuery(request, query);
  const [reminders, page] = await Promise.all([
    listReminders(session),
    listNotifications(session, before),
  ]);
  return { reminders, ...page };
});
