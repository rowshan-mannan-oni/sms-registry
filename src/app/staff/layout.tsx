import { cookies } from "next/headers";
import { MobileMenu } from "@/components/shell/mobile-menu";
import type { NavItem } from "@/components/shell/nav-links";
import { NavLinks } from "@/components/shell/nav-links";
import { SignOutButton } from "@/components/shell/sign-out-button";
import { UserMenu } from "@/components/shell/user-menu";
import { Wordmark } from "@/components/shell/wordmark";
import { requireStaff } from "@/features/auth/guards";
import { ROLE_LABEL, type StaffRole } from "@/features/auth/rules";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { countForBell } from "@/features/notifications/queries";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

// Each staff role sees only its own sections. The pages and API check the role too.
const STAFF_NAV: Record<StaffRole, readonly NavItem[]> = {
  REGISTRY: [
    { href: "/staff", label: "Dashboard" },
    { href: "/staff/students", label: "Students" },
    { href: "/staff/modules", label: "Modules", also: ["/staff/assessments"] },
    { href: "/staff/accounts", label: "Accounts" },
  ],
  ACADEMIC: [
    { href: "/staff", label: "Dashboard" },
    { href: "/staff/modules", label: "My modules", also: ["/staff/assessments"] },
  ],
};

export default async function StaffLayout({ children }: LayoutProps<"/staff">) {
  // For the name in the menu. Each page still runs its own check: layouts don't re-run
  // on navigation, so they can't be the only guard.
  const session = await requireStaff();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const user = { name: session.name, email: session.email, roleLabel: ROLE_LABEL[session.role] };
  const nav = STAFF_NAV[session.role];
  // Academics get notifications; the Registry works from its dashboard.
  const bell = session.role === "ACADEMIC" && (
    <NotificationBell href="/staff/notifications" initial={await countForBell(session)} />
  );

  return (
    <div className="min-h-dvh sm:grid sm:grid-cols-[15rem_1fr]">
      <aside className="bg-shelf border-border sticky top-0 flex h-dvh flex-col border-r max-sm:hidden">
        <div className="flex items-center justify-between gap-2 py-3 pr-3 pl-5">
          <Wordmark href="/staff" />
          {bell}
        </div>
        <nav aria-label="Main" className="flex-1 px-3">
          <NavLinks items={nav} layout="sidebar" />
        </nav>
        <div className="border-border flex flex-col gap-2 border-t p-3">
          <UserMenu user={user} theme={theme} placement="sidebar" />
          <SignOutButton />
        </div>
      </aside>

      <header className="bg-shelf border-border sticky top-0 z-40 flex h-14 items-center justify-between border-b px-4 sm:hidden">
        <Wordmark href="/staff" />
        <div className="flex items-center gap-1">
          {bell}
          <MobileMenu items={nav} user={user} theme={theme} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
