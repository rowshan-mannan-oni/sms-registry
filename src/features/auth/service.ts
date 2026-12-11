import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "./password";

// Hashed on first use. Checking an unknown email against it takes as long as a real
// check, so response time doesn't reveal which emails have accounts.
let dummyHash: Promise<string> | undefined;

/** The user if the email and password match an account, otherwise null. */
export async function authenticate(
  email: string,
  password: string,
): Promise<{ id: string; role: Role } | null> {
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, role: true, passwordHash: true, deactivatedAt: true },
  });

  // A deactivated account gets the same answer and timing as an unknown one.
  if (!user || user.deactivatedAt) {
    await verifyPassword(password, await (dummyHash ??= hashPassword("not-a-real-password")));
    return null;
  }
  return (await verifyPassword(password, user.passwordHash))
    ? { id: user.id, role: user.role }
    : null;
}
