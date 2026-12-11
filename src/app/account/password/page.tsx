import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/shell/sign-out-button";
import { ChangePasswordForm } from "@/features/accounts/components/change-password-form";
import { homeFor } from "@/features/auth/rules";
import { getSession } from "@/features/auth/session";

export const metadata: Metadata = { title: "Change password" };

// Not requireUser(): it sends anyone who must change their password here, so it would loop.
export default async function ChangePasswordPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/account/password");
  const home = homeFor(session.role);
  const forced = session.mustChangePassword;

  return (
    <main className="bg-shelf min-h-dvh px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-sm">
        <span className="border-manila-edge bg-manila font-heading relative top-px inline-block rounded-t-xl border border-b-0 px-4 pt-2 pb-1.5 font-semibold">
          Registry
        </span>
        <div className="border-manila-edge bg-background rounded-xl rounded-tl-none border p-6 sm:p-8">
          <h1 className="text-[28px] font-bold">
            {forced ? "Choose your password" : "Change password"}
          </h1>
          <p className="text-muted-ink mt-1">
            {forced
              ? `Welcome, ${session.name}. You signed in with a temporary password: choose your own before you go on.`
              : "You’ll stay signed in here. Any other devices are signed out."}
          </p>
          <div className="mt-6">
            <ChangePasswordForm home={home} />
          </div>
          <div className="border-border mt-6 flex items-center justify-between gap-4 border-t pt-4">
            {forced ? (
              <span className="text-muted-ink text-[14px]">Not you?</span>
            ) : (
              <Link
                href={home}
                className="text-ledger font-semibold underline-offset-4 hover:underline"
              >
                Back
              </Link>
            )}
            <SignOutButton />
          </div>
        </div>
      </div>
    </main>
  );
}
