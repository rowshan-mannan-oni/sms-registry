import { db } from "@/lib/db";

/** Staff accounts, Registry first, with who created them and the latest change. */
export async function listStaffAccounts() {
  const users = await db.user.findMany({
    where: { role: { not: "STUDENT" } },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      mustChangePassword: true,
      deactivatedAt: true,
      accountEvents: {
        orderBy: { at: "desc" },
        select: { action: true, at: true, actor: { select: { name: true } } },
      },
    },
  });
  return users.map(({ accountEvents, ...user }) => ({
    ...user,
    created: accountEvents.find((e) => e.action === "CREATED") ?? null,
    latest: accountEvents.find((e) => e.action !== "CREATED") ?? null,
  }));
}

export type StaffAccount = Awaited<ReturnType<typeof listStaffAccounts>>[number];
