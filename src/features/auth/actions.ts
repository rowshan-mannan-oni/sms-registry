"use server";

// Server Actions are public endpoints: anyone can call them with any input,
// so everything is validated here, on the server.

import { redirect } from "next/navigation";
import { homeFor, safeRedirectPath } from "./rules";
import { signInSchema } from "./schemas";
import { authenticate } from "./service";
import { createSession, deleteSession } from "./session";

export type SignInState = { error: string; email: string } | undefined;

// The same message for an unknown email and a wrong password.
const INVALID = "Email or password is incorrect.";

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "");
  const parsed = signInSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: "Enter your email and password.", email };

  const user = await authenticate(parsed.data.email, parsed.data.password);
  if (!user) return { error: INVALID, email };

  await createSession(user.id);
  // Back to the page they asked for (if it's on this site), otherwise their home.
  redirect(safeRedirectPath(formData.get("next")) ?? homeFor(user.role));
}

export async function signOut(): Promise<void> {
  await deleteSession();
  redirect("/login");
}
