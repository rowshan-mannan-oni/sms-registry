// Pure auth rules (no database, no cookies), so they can be unit-tested.

import type { Role } from "@/generated/prisma/enums";
import { SESSION_LIFETIME_DAYS } from "@/lib/config";

const LIFETIME_MS = SESSION_LIFETIME_DAYS * 24 * 60 * 60 * 1000;

export function sessionExpiry(now: Date): Date {
  return new Date(now.getTime() + LIFETIME_MS);
}

/**
 * Sliding expiry: a session in use is extended once less than half its lifetime is
 * left. Extending only then means one database write every few days, not every request.
 */
export function shouldRenew(expiresAt: Date, now: Date): boolean {
  return expiresAt.getTime() - now.getTime() < LIFETIME_MS / 2;
}

export type StaffRole = Exclude<Role, "STUDENT">;

/** Registry and academic staff share the /staff area; what they can do differs. */
export function isStaff(role: Role): role is StaffRole {
  return role !== "STUDENT";
}

export const ROLE_LABEL: Record<Role, string> = {
  REGISTRY: "Registry staff",
  ACADEMIC: "Academic staff",
  STUDENT: "Student",
};

/**
 * Accounts are managed only from the level above. In the app, Registry manages
 * Academic accounts (students' logins come with enrolment). Registry accounts are
 * managed only by the setup script, so nobody can create or unlock an account
 * with their own level of access.
 */
export function canManageStaffAccount(actor: Role, target: Role): boolean {
  return actor === "REGISTRY" && target === "ACADEMIC";
}

/** Where each role lands after signing in. */
export function homeFor(role: Role): string {
  return isStaff(role) ? "/staff" : "/student";
}

const BASE = "http://internal.invalid";

/**
 * The `next` path to return to after sign-in, or null if it isn't safe.
 * Only paths on this site are allowed: anything that resolves to another origin
 * (`//evil.com`, `/\evil.com`, `https://…`, `javascript:…`) is refused (no open redirect).
 */
export function safeRedirectPath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 2048) return null;

  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE || url.pathname === "/login") return null;
  return url.pathname + url.search + url.hash;
}
