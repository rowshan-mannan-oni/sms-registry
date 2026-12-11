// Database sessions. The browser's cookie holds a random token; the Session table
// holds only its SHA-256, so a copy of the database can't be used to sign in.

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";
import { SESSION_COOKIE, sessionCookieOptions } from "./cookie";
import { sessionExpiry, shouldRenew } from "./rules";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Starts a session for the user and sets the cookie. Call from a Server Action only. */
export async function createSession(userId: string): Promise<void> {
  const now = new Date();
  const expiresAt = sessionExpiry(now);
  // 32 random bytes: far too many possibilities to guess.
  const token = randomBytes(32).toString("base64url");

  await db.$transaction([
    // Housekeeping: drop everyone's expired sessions, including users who never came back.
    // shortcut: runs on each sign-in without an index; move to a scheduled job if sign-ins get heavy.
    db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.session.create({ data: { id: hashToken(token), userId, expiresAt } }),
  ]);

  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
}

/** The signed-in user, or null. Looked up at most once per request (React cache). */
export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const id = hashToken(token);
  const session = await db.session.findUnique({
    where: { id },
    select: {
      expiresAt: true,
      // Only what pages need: never the password hash.
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          name: true,
          mustChangePassword: true,
          deactivatedAt: true,
          student: { select: { id: true, fullName: true, studentNumber: true } },
        },
      },
    },
  });
  if (!session) return null;
  // Deactivating deletes sessions too; this covers one that slipped through.
  if (session.user.deactivatedAt) return null;

  const now = new Date();
  if (session.expiresAt <= now) {
    await db.session.deleteMany({ where: { id } });
    return null;
  }
  // Sliding expiry: keep an active session alive. The proxy refreshes the cookie to match.
  if (shouldRenew(session.expiresAt, now)) {
    // updateMany: no error if the session was signed out in another tab a moment ago.
    await db.session.updateMany({ where: { id }, data: { expiresAt: sessionExpiry(now) } });
  }

  const { user } = session;
  return {
    sessionId: id,
    userId: user.id,
    mustChangePassword: user.mustChangePassword,
    email: user.email,
    role: user.role,
    // A CHECK constraint guarantees staff have a name and students have a record.
    name: user.name ?? user.student!.fullName,
    studentId: user.student?.id ?? null,
    studentNumber: user.student?.studentNumber ?? null,
  };
});

export type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

/** Ends the current browser's session. Call from a Server Action only. */
export async function deleteSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  store.delete(SESSION_COOKIE);
}
