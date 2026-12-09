import { ThemeSwitch } from "@/components/shared/theme-switch";
import { Button } from "@/components/ui/button";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";
import { cookies } from "next/headers";
import { signOut } from "../actions";
import type { Session } from "../session";

// Temporary: shows who is signed in until the app shell (nav + user menu) replaces it.
export async function SignedInPanel({ session, area }: { session: Session; area: string }) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10 sm:px-8">
      <h1 className="text-[28px] font-bold">{area}</h1>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
        <dt className="text-muted-ink">Name</dt>
        <dd>{session.name}</dd>
        <dt className="text-muted-ink">Email</dt>
        <dd>{session.email}</dd>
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
