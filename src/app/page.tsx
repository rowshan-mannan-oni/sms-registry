import { cookies } from "next/headers";
import { StatusBadge } from "@/components/shared/status-badge";
import { ThemeSwitch } from "@/components/shared/theme-switch";
import { Button } from "@/components/ui/button";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

// Temporary style check for the design tokens. Replaced by the login page in the auth branch.
export default async function HomePage() {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold sm:text-[32px]">SMS Registry</h1>
          <p className="text-muted-foreground mt-1">Design tokens in place. Login comes next.</p>
        </div>
        <ThemeSwitch initial={theme} />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Status badges</h2>
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="positive">Enrolled</StatusBadge>
          <StatusBadge tone="warning">Deferred</StatusBadge>
          <StatusBadge tone="neutral">Withdrawn</StatusBadge>
          <StatusBadge tone="strong">Completed</StatusBadge>
          <StatusBadge tone="alert">Overdue</StatusBadge>
          <StatusBadge tone="positive">Published</StatusBadge>
          <StatusBadge tone="alert">Withheld</StatusBadge>
          <StatusBadge tone="warning">Late</StatusBadge>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Buttons</h2>
        <div className="flex flex-wrap gap-2">
          <Button>Record payment</Button>
          <Button variant="outline">Cancel</Button>
          <Button variant="destructive">Void payment</Button>
        </div>
      </section>

      <section>
        <span className="border-manila-edge bg-manila font-heading relative top-px inline-block rounded-t-xl border border-b-0 px-4 pt-2 pb-1.5 font-semibold tabular-nums">
          SMS-2026-0001
        </span>
        <div className="border-manila-edge bg-manila rounded-xl rounded-tl-none border p-5">
          <h2 className="text-2xl font-bold sm:text-[30px]">Oliver Bennett</h2>
          <dl className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:gap-x-6">
            <div>
              <dt className="text-tab-label text-[13px] font-semibold">Programme</dt>
              <dd>BSc (Hons) Computer Science</dd>
            </div>
            <div>
              <dt className="text-tab-label text-[13px] font-semibold">Fee status</dt>
              <dd>International</dd>
            </div>
            <div>
              <dt className="text-tab-label text-[13px] font-semibold">Session</dt>
              <dd>2026/27</dd>
            </div>
          </dl>
        </div>
      </section>
    </main>
  );
}
