import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ThemeSwitch } from "@/components/shared/theme-switch";
import { LoginForm } from "@/features/auth/components/login-form";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, demoLoginsEnabled } from "@/features/auth/demo";
import { homeFor, safeRedirectPath } from "@/features/auth/rules";
import { getSession } from "@/features/auth/session";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const session = await getSession();
  if (session) redirect(homeFor(session.role));

  // Only a safe, same-site path is passed on; anything else is dropped.
  const next = safeRedirectPath((await searchParams).next) ?? undefined;

  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const demo = demoLoginsEnabled();

  return (
    <main className="bg-shelf min-h-dvh px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-sm">
        {/* The folder tab: the Registry's one signature element. */}
        <span className="border-manila-edge bg-manila font-heading relative top-px inline-block rounded-t-xl border border-b-0 px-4 pt-2 pb-1.5 font-semibold">
          Registry
        </span>
        <div className="border-manila-edge bg-background rounded-xl rounded-tl-none border p-6 sm:p-8">
          <h1 className="text-[28px] font-bold">Sign in</h1>
          <p className="text-muted-ink mt-1">Student Management System, for staff and students.</p>
          <div className="mt-6">
            <LoginForm
              demoAccounts={demo ? DEMO_ACCOUNTS : []}
              demoPassword={demo ? DEMO_PASSWORD : undefined}
              next={next}
            />
          </div>
        </div>
        <div className="mt-6 flex justify-center">
          <ThemeSwitch initial={theme} />
        </div>
      </div>
    </main>
  );
}
