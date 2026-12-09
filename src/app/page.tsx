import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ThemeSwitch } from "@/components/shared/theme-switch";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";
import { getSession } from "@/features/auth/session";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

// Temporary: proves sign-in works. Replaced by the staff and student areas in the app-shell branch.
export default async function HomePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10 sm:px-8">
      <h1 className="text-[28px] font-bold">Signed in</h1>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
        <dt className="text-muted-ink">Name</dt>
        <dd>{session.name}</dd>
        <dt className="text-muted-ink">Email</dt>
        <dd>{session.email}</dd>
        <dt className="text-muted-ink">Role</dt>
        <dd>{session.role === "STAFF" ? "Staff" : "Student"}</dd>
        {session.studentNumber && (
          <>
            <dt className="text-muted-ink">Student number</dt>
            <dd className="tabular-nums">{session.studentNumber}</dd>
          </>
        )}
      </dl>
      <div className="flex flex-wrap items-center gap-4">
        <form action={signOut}>
          <Button type="submit" variant="outline">
            Sign out
          </Button>
        </form>
        <ThemeSwitch initial={theme} />
      </div>
    </main>
  );
}
