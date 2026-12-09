import { cookies } from "next/headers";
import { MobileMenu } from "@/components/shell/mobile-menu";
import type { NavItem } from "@/components/shell/nav-links";
import { NavLinks } from "@/components/shell/nav-links";
import { SignOutButton } from "@/components/shell/sign-out-button";
import { UserMenu } from "@/components/shell/user-menu";
import { Wordmark } from "@/components/shell/wordmark";
import { requireStaff } from "@/features/auth/guards";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

// Sections are added here as each phase lands.
const STAFF_NAV: readonly NavItem[] = [
  { href: "/staff", label: "Dashboard" },
  { href: "/staff/students", label: "Students" },
  { href: "/staff/assessments", label: "Assessments" },
];

export default async function StaffLayout({ children }: LayoutProps<"/staff">) {
  // For the name in the menu. Each page still runs its own check: layouts don't re-run
  // on navigation, so they can't be the only guard.
  const session = await requireStaff();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const user = { name: session.name, email: session.email, roleLabel: "Registry staff" };

  return (
    <div className="min-h-dvh sm:grid sm:grid-cols-[15rem_1fr]">
      <aside className="bg-shelf border-border sticky top-0 flex h-dvh flex-col border-r max-sm:hidden">
        <div className="px-5 pt-5 pb-4">
          <Wordmark href="/staff" />
        </div>
        <nav aria-label="Main" className="flex-1 px-3">
          <NavLinks items={STAFF_NAV} layout="sidebar" />
        </nav>
        <div className="border-border flex flex-col gap-2 border-t p-3">
          <UserMenu user={user} theme={theme} placement="sidebar" />
          <SignOutButton />
        </div>
      </aside>

      <header className="bg-shelf border-border sticky top-0 z-40 flex h-14 items-center justify-between border-b px-4 sm:hidden">
        <Wordmark href="/staff" />
        <MobileMenu items={STAFF_NAV} user={user} theme={theme} />
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
