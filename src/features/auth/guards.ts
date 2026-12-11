// Authorisation checks. Call one at the top of EVERY page, Server Action and route
// handler that needs a signed-in user: layouts don't re-run on navigation and
// Server Actions can be called directly, so a check in a layout alone is not enough.

import { redirect } from "next/navigation";
import { homeFor, isStaff, type StaffRole } from "./rules";
import { getSession, type Session } from "./session";

/** Signed in, with a password of their own: a temporary one must be changed first. */
export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.mustChangePassword) redirect("/account/password");
  return session;
}

/**
 * Staff only; with `only`, just that staff role. Students go to their own home,
 * staff without the role to the staff home.
 */
export async function requireStaff(only?: StaffRole): Promise<Session & { role: StaffRole }> {
  const session = await requireUser();
  if (!isStaff(session.role)) redirect(homeFor(session.role));
  if (only && session.role !== only) redirect("/staff");
  return session as Session & { role: StaffRole };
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
