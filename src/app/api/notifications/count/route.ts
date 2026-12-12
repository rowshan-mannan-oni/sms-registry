import { countForBell } from "@/features/notifications/queries";
import { apiHandler } from "@/lib/api";

/** GET /api/notifications/count : `{ count }` for the bell: unread notifications plus reminders. */
export const GET = apiHandler("SIGNED_IN", async (_request, { session }) => ({
  count: await countForBell(session),
}));
