import type { Metadata } from "next";
import Link from "next/link";
import { Children, type ReactNode } from "react";
import type { StaffViewer } from "@/features/assessments/access";
import { dueWording } from "@/features/assessments/display";
import { listRecentLateSubmissions, listUpcomingDeadlines } from "@/features/assessments/queries";
import { requireStaff } from "@/features/auth/guards";
import { listOverdueAccounts } from "@/features/fees/queries";
import { WITHHOLD_REASON } from "@/features/results/display";
import {
  listAwaitingMarking,
  listUnpublishedMarks,
  listWithheldStudents,
} from "@/features/results/queries";
import { ENROLMENT_STATUS } from "@/features/students/display";
import { countStudentsByStatus } from "@/features/students/queries";
import { academicYearFor } from "@/features/students/rules";
import type { EnrolmentStatus } from "@/generated/prisma/enums";
import { DASHBOARD_LIST_SIZE } from "@/lib/config";
import { todayInLondon } from "@/lib/dates";
import { formatDate, formatDateTime, formatList, formatLongDate, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

const ORDER: EnrolmentStatus[] = ["ENROLLED", "DEFERRED", "WITHDRAWN", "COMPLETED"];

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "What needs attention": lists for the signed-in role, not stat cards. */
export default async function StaffDashboardPage({ searchParams }: PageProps<"/staff">) {
  const staff = await requireStaff();
  // `?show=<list id>` opens one list in full; the others show their first few.
  const show = (await searchParams).show;
  const open = typeof show === "string" ? show : undefined;
  const { role } = staff;
  const now = new Date();
  const session = academicYearFor(todayInLondon(now));
  const counts = await countStudentsByStatus(session);

  const parts = ORDER.filter((status) => counts[status]).map(
    (status) => `${counts[status]} ${ENROLMENT_STATUS[status].label.toLowerCase()}`,
  );

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-ink mt-1">Today, {formatLongDate(now)}</p>
        <p className="mt-4">
          {parts.length > 0
            ? `${formatList(parts)} in ${session}.`
            : `No students are enrolled in ${session} yet.`}
        </p>
      </div>
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
        {role === "REGISTRY" ? (
          <RegistryLists staff={staff} open={open} />
        ) : (
          <AcademicLists staff={staff} now={now} open={open} />
        )}
      </div>
    </div>
  );
}

async function RegistryLists({ staff, open }: { staff: StaffViewer; open?: string }) {
  const [overdue, withheld, unpublished] = await Promise.all([
    listOverdueAccounts(),
    listWithheldStudents(),
    listUnpublishedMarks(staff),
  ]);
  const toSignOff = unpublished.filter((a) => a.awaitingSignOff > 0);
  return (
    <>
      <Section
        open={open}
        id="overdue"
        title="Overdue fees"
        total={overdue.length}
        empty="No overdue balances."
      >
        {overdue.map((s) => (
          <Row
            key={s.id}
            href={`/staff/students/${s.id}`}
            title={s.fullName}
            detail={[
              s.studentNumber,
              s.status !== "ENROLLED" && ENROLMENT_STATUS[s.status].label.toLowerCase(),
              s.feeHoldWaivedAt !== null && "results shown anyway",
            ]}
            aside={
              <>
                <span className="text-red-ink font-semibold">
                  {formatMoney(s.summary.overduePence)}
                </span>
                <span className="text-muted-ink block text-[14px]">
                  {count(s.summary.daysOverdue, "day")}
                </span>
              </>
            }
          />
        ))}
      </Section>
      <Section
        open={open}
        id="withheld"
        title="Results withheld"
        total={withheld.length}
        empty="No results are withheld."
      >
        {withheld.map((s) => (
          <Row
            key={s.id}
            href={`/staff/students/${s.id}`}
            title={s.fullName}
            detail={[
              s.studentNumber,
              formatList([...new Set(s.marks.map((m) => WITHHOLD_REASON[m.withheldReason!]))]),
            ]}
            aside={count(s.marks.length, "result")}
          />
        ))}
      </Section>
      <Section
        open={open}
        id="sign-off"
        title="Awaiting exam board sign-off"
        total={toSignOff.length}
        empty="No marks are waiting for sign-off."
      >
        {toSignOff.map((a) => (
          <Row
            key={a.id}
            href={`/staff/assessments/${a.id}?tab=marks`}
            title={a.title}
            detail={[a.module.code]}
            aside={count(a.awaitingSignOff, "mark")}
          />
        ))}
      </Section>
    </>
  );
}

/** Only the academic's own modules (`tutorScope`). */
async function AcademicLists({
  staff,
  now,
  open,
}: {
  staff: StaffViewer;
  now: Date;
  open?: string;
}) {
  const [deadlines, awaiting, unpublished, late] = await Promise.all([
    listUpcomingDeadlines(staff, now),
    listAwaitingMarking(staff, now),
    listUnpublishedMarks(staff),
    listRecentLateSubmissions(staff, now),
  ]);
  return (
    <>
      <Section
        open={open}
        id="deadlines"
        title="Deadlines in the next 7 days"
        total={deadlines.length}
        empty="No deadlines this week."
      >
        {deadlines.map((a) => (
          <Row
            key={a.id}
            href={`/staff/assessments/${a.id}?tab=work`}
            title={a.title}
            detail={[a.module.code, formatDateTime(a.deadline)]}
            aside={
              <>
                {dueWording(a.deadline, now)}
                <span className="text-muted-ink block text-[14px]">
                  {a._count.submissions} handed in
                </span>
              </>
            }
          />
        ))}
      </Section>
      <Section
        open={open}
        id="awaiting"
        title="Awaiting marking"
        total={awaiting.length}
        empty="All handed-in work past its deadline is marked."
      >
        {awaiting.map((a) => (
          <Row
            key={a.id}
            href={`/staff/assessments/${a.id}?tab=marks`}
            title={a.title}
            detail={[a.module.code, `deadline ${formatDate(a.deadline)}`]}
            aside={`${a.unmarked} to mark`}
          />
        ))}
      </Section>
      <Section
        open={open}
        id="unpublished"
        title="Marks not published"
        total={unpublished.length}
        empty="Every saved mark is published."
      >
        {unpublished.map((a) => (
          <Row
            key={a.id}
            href={`/staff/assessments/${a.id}?tab=marks`}
            title={a.title}
            detail={[
              a.module.code,
              a.ready > 0 && `${a.ready} signed off, ready to publish`,
              a.awaitingSignOff > 0 && `${a.awaitingSignOff} awaiting sign-off`,
            ]}
            aside={count(a.ready + a.awaitingSignOff, "mark")}
          />
        ))}
      </Section>
      <Section
        open={open}
        id="late"
        title="Late work, last 14 days"
        total={late.length}
        empty="No late work in the last 14 days."
      >
        {late.map((s) => (
          <Row
            key={s.id}
            href={`/staff/assessments/${s.assessment.id}?tab=work`}
            title={s.student.fullName}
            detail={[s.assessment.title]}
            aside={<span className="text-[14px]">{formatDateTime(s.submittedAt)}</span>}
          />
        ))}
      </Section>
    </>
  );
}

/**
 * A dashboard list: the first few rows, and a "Show all" link when there are more, so a
 * busy term can't turn the dashboard into an endless page. The heading has the full count.
 */
function Section({
  id,
  title,
  total,
  empty,
  open,
  children,
}: {
  id: string;
  title: string;
  total: number;
  empty: string;
  /** The list opened in full (`?show=`), if any. */
  open?: string;
  children: ReactNode;
}) {
  const rows = Children.toArray(children);
  const expanded = open === id;
  return (
    <section aria-labelledby={`${id}-heading`} className="flex min-w-0 flex-col gap-2">
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {title} <span className="text-muted-ink font-normal tabular-nums">({total})</span>
      </h2>
      {total === 0 ? (
        <p className="text-muted-ink border-border border-y py-3">{empty}</p>
      ) : (
        <ul className="divide-border border-border divide-y border-y">
          {expanded ? rows : rows.slice(0, DASHBOARD_LIST_SIZE)}
        </ul>
      )}
      {rows.length > DASHBOARD_LIST_SIZE && (
        <Link
          href={expanded ? `/staff#${id}-heading` : `/staff?show=${id}#${id}-heading`}
          className="text-ledger inline-flex min-h-11 w-fit items-center font-semibold underline-offset-4 hover:underline"
        >
          {expanded ? "Show fewer" : `Show all ${total}`}
        </Link>
      )}
    </section>
  );
}

/** One item: the whole row is the link's target, details on a second line. */
function Row({
  href,
  title,
  detail,
  aside,
}: {
  href: string;
  title: string;
  detail: (string | false | null)[];
  aside: ReactNode;
}) {
  return (
    <li className="hover:bg-hover relative flex items-start justify-between gap-4 px-1 py-2.5">
      <div className="min-w-0">
        {/* The link's ::after covers the row, so the row is one big target. */}
        <Link
          href={href}
          className="focus-visible:after:outline-ring font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2"
        >
          {title}
        </Link>
        <p className="text-muted-ink text-[14px]">{detail.filter(Boolean).join(", ")}</p>
      </div>
      <div className="shrink-0 text-right tabular-nums">{aside}</div>
    </li>
  );
}
