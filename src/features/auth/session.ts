// Database sessions. The browser's cookie holds a random token; the Session table
// holds only its SHA-256, so a copy of the database can't be used to sign in.

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { SESSION_LIFETIME_DAYS } from "@/lib/config";
import { db } from "@/lib/db";

const COOKIE = "session";
const DAY_MS = 24 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Starts a session for the user and sets the cookie. Call from a Server Action only.
 * shortcut: fixed lifetime with no sliding renewal; add renewal with proxy.ts, which can refresh the cookie.
 */
export async function createSession(userId: string): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_DAYS * DAY_MS);
  // 32 random bytes: far too many possibilities to guess.
  const token = randomBytes(32).toString("base64url");

  await db.$transaction([
    // Housekeeping: drop this user's expired sessions.
    db.session.deleteMany({ where: { userId, expiresAt: { lt: now } } }),
    db.session.create({ data: { id: hashToken(token), userId, expiresAt } }),
  ]);

  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // page scripts can't read it, so injected JavaScript can't steal it
    secure: process.env.NODE_ENV === "production", // https only once deployed
    sameSite: "lax", // not sent on cross-site form posts
    path: "/",
    expires: expiresAt,
  });
}

/** The signed-in user, or null. Looked up at most once per request (React cache). */
export const getSession = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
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
          student: { select: { id: true, fullName: true, studentNumber: true } },
        },
      },
    },
  });
  if (!session) return null;

  if (session.expiresAt <= new Date()) {
    await db.session.deleteMany({ where: { id } });
    return null;
  }

  const { user } = session;
  return {
    userId: user.id,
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
  const token = store.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  store.delete(COOKIE);
}
