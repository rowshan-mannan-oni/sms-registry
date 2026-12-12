import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Row, Section } from "@/components/shared/attention-list";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { RecordHeader } from "@/components/shared/record-header";
import { TabLink } from "@/components/shared/tab-link";
import type { StaffViewer } from "@/features/assessments/access";
import { AssessmentRows } from "@/features/assessments/components/assessment-rows";
import { NewAssessmentDialog } from "@/features/assessments/components/new-assessment-dialog";
import { dueWording } from "@/features/assessments/display";
import {
  listAssessments,
  listModuleComments,
  listModules as listFormModules,
  listUpcomingDeadlines,
} from "@/features/assessments/queries";
import { requireStaff } from "@/features/auth/guards";
import { ModuleMarks } from "@/features/modules/components/module-marks";
import { ModuleQuestions } from "@/features/modules/components/module-questions";
import { getModule } from "@/features/modules/queries";
import {
  getModuleMarks,
  listAwaitingMarking,
  listUnpublishedMarks,
} from "@/features/results/queries";
import { formatDate, formatDateTime } from "@/lib/format";
import { cursorParam, pageParam } from "@/lib/paging";

type Props = PageProps<"/staff/modules/[id]">;

const TABS = ["overview", "assessments", "students", "questions"] as const;
type Tab = (typeof TABS)[number];

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const mod = await getModule((await params).id, await requireStaff());
  return { title: mod ? `${mod.code} ${mod.title}` : "Module not found" };
}

/** Everything about one module, by tab. Academics open only their own; the Registry reads any. */
export default async function ModulePage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  const mod = await getModule((await params).id, staff);
  if (!mod) notFound();
  const query = await searchParams;
  const tab: Tab = TABS.find((t) => t === query.tab) ?? "overview";
  const base = `/staff/modules/${mod.id}`;
  const academic = staff.role === "ACADEMIC";
  const tutors = mod.tutors.map((t) => t.user.name).join(", ");

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/staff/modules"
        className="text-ledger w-fit font-semibold underline-offset-4 hover:underline"
      >
        {academic ? "My modules" : "All modules"}
      </Link>

      <RecordHeader
        number={mod.code}
        name={mod.title}
        fields={[
          { label: "Programme", value: `${mod.programme.name} (${mod.programme.code})` },
          { label: "Credits", value: mod.credits },
          { label: "Tutors", value: tutors || "None yet" },
        ]}
        actions={
          academic && (
            <NewAssessmentDialog modules={await listFormModules(staff)} moduleId={mod.id} />
          )
        }
      />

      <nav aria-label="Module" className="border-border flex gap-x-6 overflow-x-auto border-b">
        {TABS.map((t) => (
          <TabLink key={t} href={t === "overview" ? base : `${base}?tab=${t}`} current={tab === t}>
            {t[0]!.toUpperCase() + t.slice(1)}
          </TabLink>
        ))}
      </nav>

      {tab === "overview" ? (
        <Overview staff={staff} moduleId={mod.id} base={base} show={query.show} />
      ) : tab === "assessments" ? (
        <Assessments staff={staff} moduleId={mod.id} base={base} page={query.page} />
      ) : tab === "students" ? (
        <Students moduleId={mod.id} linkStudents={!academic} />
      ) : (
        <Questions staff={staff} moduleId={mod.id} base={base} before={query.before} />
      )}
    </div>
  );
}

type TabProps = { staff: StaffViewer; moduleId: string; base: string };
type Param = string | string[] | undefined;

/** This module's to-do lists, as on the dashboard. */
async function Overview({ staff, moduleId, base, show }: TabProps & { show: Param }) {
  const now = new Date();
  const [deadlines, awaiting, unpublished] = await Promise.all([
    listUpcomingDeadlines(staff, now, moduleId),
    listAwaitingMarking(staff, now, moduleId),
    listUnpublishedMarks(staff, moduleId),
  ]);
  const open = typeof show === "string" ? show : undefined;
  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
      <Section
        base={base}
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
            detail={[formatDateTime(a.deadline)]}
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
        base={base}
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
            detail={[`deadline ${formatDate(a.deadline)}`]}
            aside={`${a.unmarked} to mark`}
          />
        ))}
      </Section>
      <Section
        base={base}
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
              a.ready > 0 && `${a.ready} signed off, ready to publish`,
              a.awaitingSignOff > 0 && `${a.awaitingSignOff} awaiting sign-off`,
            ]}
            aside={count(a.ready + a.awaitingSignOff, "mark")}
          />
        ))}
      </Section>
    </div>
  );
}

/** Drafts and open in full, closed ones a page at a time (as the old Assessments list). */
async function Assessments({ staff, moduleId, base, page }: TabProps & { page: Param }) {
  const { current, closed, closedPaging } = await listAssessments(
    staff,
    pageParam.parse(page),
    moduleId,
  );
  if (current.length === 0 && closedPaging.total === 0) {
    return (
      <EmptyState title="No assessments yet">
        {staff.role === "ACADEMIC"
          ? "Create one with New assessment, write the brief, then publish it to students."
          : "The module’s tutors create them."}
      </EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      {current.length > 0 ? (
        <AssessmentRows items={current} />
      ) : (
        <p className="text-muted-ink">No drafts or open assessments.</p>
      )}
      {closedPaging.total > 0 && (
        <section aria-labelledby="closed-heading" className="flex flex-col gap-3">
          <h2 id="closed-heading" className="text-lg font-semibold">
            Closed
          </h2>
          <AssessmentRows items={closed} />
          <Pagination
            {...closedPaging}
            hrefFor={(n) => `${base}?tab=assessments${n > 1 ? `&page=${n}` : ""}#closed-heading`}
          />
        </section>
      )}
    </div>
  );
}

async function Students({ moduleId, linkStudents }: { moduleId: string; linkStudents: boolean }) {
  const marks = await getModuleMarks(moduleId);
  return marks && <ModuleMarks marks={marks} linkStudents={linkStudents} />;
}

/** Every thread on the module, newest first; answering happens on the assessment. */
async function Questions({ staff, moduleId, base, before }: TabProps & { before: Param }) {
  const cursor = cursorParam.parse(before);
  const { comments, older } = await listModuleComments(moduleId, { staff }, cursor);
  return (
    <ModuleQuestions
      comments={comments}
      assessmentHref={(id) => `/staff/assessments/${id}`}
      newestHref={cursor && `${base}?tab=questions#questions-heading`}
      olderHref={older ? `${base}?tab=questions&before=${older}#questions-heading` : undefined}
    />
  );
}
