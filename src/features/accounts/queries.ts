import { db } from "@/lib/db";
import { pageWindow } from "@/lib/paging";

const event = { action: true, at: true, actor: { select: { name: true } } } as const;

/**
 * One page of staff accounts, Registry first, with who created each one, its latest
 * change and the modules it teaches. Only those two events are read, never the whole
 * account history: one small query per account on the page (at most 20), each using the
 * (userId, at) index.
 */
export async function listStaffAccounts(requestedPage = 1) {
  const where = { role: { not: "STUDENT" as const } };
  const { skip, ...paging } = pageWindow(await db.user.count({ where }), requestedPage);
  const users = await db.user.findMany({
    where,
    orderBy: [{ role: "asc" }, { name: "asc" }, { id: "asc" }],
    skip,
    take: paging.pageSize,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      mustChangePassword: true,
      deactivatedAt: true,
      tutorOf: {
        orderBy: { module: { code: "asc" } },
        select: { module: { select: { id: true, code: true, title: true } } },
      },
      // Created once, so at most one row.
      accountEvents: { where: { action: "CREATED" }, take: 1, select: event },
    },
  });
  // The latest other change for each account on this page (at most one each).
  const latest = await Promise.all(
    users.map((u) =>
      db.accountEvent.findFirst({
        where: { userId: u.id, action: { not: "CREATED" } },
        orderBy: [{ at: "desc" }, { id: "desc" }],
        select: event,
      }),
    ),
  );
  const accounts = users.map(({ accountEvents, ...user }, i) => ({
    ...user,
    created: accountEvents[0] ?? null,
    latest: latest[i],
  }));
  return { accounts, ...paging };
}

export type StaffAccount = Awaited<ReturnType<typeof listStaffAccounts>>["accounts"][number];
