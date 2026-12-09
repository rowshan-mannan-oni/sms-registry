import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "./password";

// Hashed on first use. Checking an unknown email against it takes as long as a real
// check, so response time doesn't reveal which emails have accounts.
let dummyHash: Promise<string> | undefined;

/** The user's id if the email and password match an account, otherwise null. */
export async function authenticate(email: string, password: string): Promise<string | null> {
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true },
  });

  if (!user) {
    await verifyPassword(password, await (dummyHash ??= hashPassword("not-a-real-password")));
    return null;
  }
  return (await verifyPassword(password, user.passwordHash)) ? user.id : null;
}
