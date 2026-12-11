// Account management: create staff accounts, reset passwords, deactivate, and change
// your own password. Every change is written with an AccountEvent saying who did it,
// in the same transaction, so the history can't miss a change.
//
// `actor` is the signed-in member of staff, or SETUP for the setup script and seed,
// which are the only way to manage Registry accounts.

import { generateTemporaryPassword, hashPassword, verifyPassword } from "@/features/auth/password";
import { canManageStaffAccount } from "@/features/auth/rules";
import type { ChangePasswordInput, StaffAccountInput } from "@/features/auth/schemas";
import type { Session } from "@/features/auth/session";
import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RuleError,
  ValidationError,
} from "@/lib/errors";

export const SETUP = "SETUP" as const;
export type Actor = Pick<Session, "userId" | "role"> | typeof SETUP;

const actorId = (actor: Actor) => (actor === SETUP ? null : actor.userId);

/** Loads the target account and refuses unless `actor` may manage it. */
async function managedAccount(actor: Actor, userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, deactivatedAt: true },
  });
  if (!user) throw new NotFoundError("This account doesn't exist.");
  if (actor !== SETUP) {
    if (actor.userId === user.id)
      throw new ForbiddenError("You can't manage your own account here.");
    if (!canManageStaffAccount(actor.role, user.role)) {
      throw new ForbiddenError("Only the setup script can manage this account.");
    }
  }
  return user;
}

/** A new staff account with a one-time password, which the person must change at first sign-in. */
export async function createStaffAccount(
  input: StaffAccountInput,
  role: Exclude<Role, "STUDENT">,
  actor: Actor,
) {
  if (actor !== SETUP && !canManageStaffAccount(actor.role, role)) {
    throw new ForbiddenError("Only the setup script can create this kind of account.");
  }
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  // A duplicate email fails on User_email_key → 409 on the email field.
  const user = await db.user.create({
    data: {
      ...input,
      role,
      passwordHash,
      mustChangePassword: true,
      accountEvents: { create: { action: "CREATED", actorId: actorId(actor) } },
    },
    select: { id: true, name: true, email: true, role: true },
  });
  return { ...user, temporaryPassword };
}

/**
 * Replaces a forgotten password with a one-time one and signs the person out
 * everywhere. Used for staff accounts and, through the student record, students.
 */
async function resetPassword(userId: string, actor: Actor) {
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: true } }),
    db.session.deleteMany({ where: { userId } }),
    db.accountEvent.create({ data: { userId, action: "PASSWORD_RESET", actorId: actorId(actor) } }),
  ]);
  return { temporaryPassword };
}

export async function resetStaffPassword(userId: string, actor: Actor) {
  await managedAccount(actor, userId);
  return resetPassword(userId, actor);
}

/** Registry resets a student's password from their record (the login came with enrolment). */
export async function resetStudentPassword(studentId: string, actor: Actor) {
  const user = await db.user.findUnique({ where: { studentId }, select: { id: true } });
  if (!user) throw new NotFoundError("This student doesn't have a login.");
  return resetPassword(user.id, actor);
}

/**
 * Deactivates (signs out everywhere, sign-in refused) or reactivates a staff account.
 * The update only applies if the account is still in the state staff were looking at,
 * so two people clicking at once get a clear 409 rather than a double entry.
 */
export async function setStaffAccountActive(userId: string, active: boolean, actor: Actor) {
  await managedAccount(actor, userId);
  return db.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({
      where: { id: userId, deactivatedAt: active ? { not: null } : null },
      data: { deactivatedAt: active ? null : new Date() },
    });
    if (count === 0) {
      throw new ConflictError(`This account is already ${active ? "active" : "deactivated"}.`);
    }
    if (!active) await tx.session.deleteMany({ where: { userId } });
    await tx.accountEvent.create({
      data: { userId, action: active ? "REACTIVATED" : "DEACTIVATED", actorId: actorId(actor) },
    });
    return { active };
  });
}

/**
 * The signed-in user sets their own password. The current one is checked (so an
 * unattended open session can't take the account over), and every other session is
 * signed out; this one stays signed in.
 */
export async function changeOwnPassword(
  session: Pick<Session, "userId" | "sessionId">,
  input: ChangePasswordInput,
) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: session.userId },
    select: { passwordHash: true },
  });
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw new ValidationError({ currentPassword: ["That isn't your current password."] });
  }
  const passwordHash = await hashPassword(input.newPassword);
  await db.$transaction([
    db.user.update({
      where: { id: session.userId },
      data: { passwordHash, mustChangePassword: false },
    }),
    db.session.deleteMany({ where: { userId: session.userId, id: { not: session.sessionId } } }),
    db.accountEvent.create({
      data: { userId: session.userId, action: "PASSWORD_CHANGED", actorId: session.userId },
    }),
  ]);
  return { changed: true };
}

/**
 * Sets the modules an academic teaches (the whole set): they see and work on only those
 * modules' assessments. Each assignment records who made it and when.
 * shortcut: two officers saving at once means the last save wins, and removing a module
 * keeps no history; add an event per change if that's ever needed.
 */
export async function setTutorModules(userId: string, moduleIds: string[], assignedById: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) throw new NotFoundError("This account doesn't exist.");
  if (user.role !== "ACADEMIC") throw new RuleError("Only academic staff teach modules.");
  const known = await db.module.count({ where: { id: { in: moduleIds } } });
  if (known !== moduleIds.length) {
    throw new ValidationError({ moduleIds: ["Choose modules from the list."] });
  }
  await db.$transaction([
    db.moduleTutor.deleteMany({ where: { userId, moduleId: { notIn: moduleIds } } }),
    db.moduleTutor.createMany({
      data: moduleIds.map((moduleId) => ({ moduleId, userId, assignedById })),
      skipDuplicates: true,
    }),
  ]);
  return { moduleIds };
}
