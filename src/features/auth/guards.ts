// Authorisation checks. Call one at the top of EVERY page, Server Action and route
// handler that needs a signed-in user: layouts don't re-run on navigation and
// Server Actions can be called directly, so a check in a layout alone is not enough.

import { redirect } from "next/navigation";
import { homeFor } from "./rules";
import { getSession, type Session } from "./session";

export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/** Staff only. Anyone else is sent to their own home. */
export async function requireStaff(): Promise<Session & { role: "STAFF" }> {
  const session = await requireUser();
  if (session.role !== "STAFF") redirect(homeFor(session.role));
  return session as Session & { role: "STAFF" };
}

export type StudentSession = Session & {
  role: "STUDENT";
  studentId: string;
  studentNumber: string;
};

/**
 * Students only. Returns their own studentId: student pages must load data with THIS
 * id, never one from the URL or the form, so nobody can view another student's
 * records by changing an id (IDOR).
 */
export async function requireStudent(): Promise<StudentSession> {
  const session = await requireUser();
  if (session.role !== "STUDENT" || !session.studentId) redirect(homeFor(session.role));
  return session as StudentSession;
}
