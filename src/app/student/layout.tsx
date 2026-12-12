import { cookies } from "next/headers";
import type { NavItem } from "@/components/shell/nav-links";
import { NavLinks } from "@/components/shell/nav-links";
import { SignOutButton } from "@/components/shell/sign-out-button";
import { UserMenu } from "@/components/shell/user-menu";
import { Wordmark } from "@/components/shell/wordmark";
import { requireStudent } from "@/features/auth/guards";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { countForBell } from "@/features/notifications/queries";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";
import { cn } from "@/lib/utils";

const STUDENT_NAV: readonly NavItem[] = [
  { href: "/student", label: "Overview" },
  { href: "/student/modules", label: "My modules", also: ["/student/assessments"] },
  { href: "/student/fees", label: "Fees" },
];

export default async function StudentLayout({ children }: LayoutProps<"/student">) {
  // For the name in the menu; each page still runs its own check.
  const session = await requireStudent();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const user = { name: session.name, email: session.email, roleLabel: "Student" };
  const hasSections = STUDENT_NAV.length > 1;

  return (
    <div className="min-h-dvh">
      <header className="bg-shelf border-border border-b">
        <div className="mx-auto flex h-14 max-w-[760px] items-center justify-between gap-3 px-4">
          <Wordmark href="/student" />
          <div className="flex min-w-0 items-center gap-2">
            <NotificationBell href="/student/notifications" initial={await countForBell(session)} />
            <UserMenu user={user} theme={theme} placement="header" />
            <SignOutButton className="shrink-0" />
          </div>
        </div>
        {hasSections && (
          <nav aria-label="Main" className="mx-auto max-w-[760px] px-3 pb-2 max-sm:hidden">
            <NavLinks items={STUDENT_NAV} layout="row" />
          </nav>
        )}
      </header>

      <main
        className={cn(
          "mx-auto w-full max-w-[760px] px-4 py-6 sm:py-8",
          hasSections && "max-sm:pb-24",
        )}
      >
        {children}
      </main>

      {/* Phones: a thumb-reachable tab bar instead of the top links. */}
      {hasSections && (
        <nav
          aria-label="Main"
          className="bg-shelf border-border fixed inset-x-0 bottom-0 border-t pb-[env(safe-area-inset-bottom)] sm:hidden"
        >
          <NavLinks items={STUDENT_NAV} layout="tabs" />
        </nav>
      )}
    </div>
  );
}
