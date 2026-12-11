import { db } from "@/lib/db";

/** Staff accounts, Registry first, with who created them, the latest change and modules taught. */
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
      tutorOf: {
        orderBy: { module: { code: "asc" } },
        select: { module: { select: { id: true, code: true, title: true } } },
      },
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
