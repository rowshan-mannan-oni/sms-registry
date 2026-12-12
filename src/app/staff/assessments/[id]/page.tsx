import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { CursorPagination } from "@/components/shared/pagination";
import { RecordHeader } from "@/components/shared/record-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { requireStaff } from "@/features/auth/guards";
import { Marksheet } from "@/features/results/components/marksheet";
import { SignOffDialog } from "@/features/results/components/release-dialogs";
import { MarkHistory } from "@/features/results/components/mark-history";
import { getAssessmentMarkHistory, getMarksheet } from "@/features/results/queries";
import { buttonVariants } from "@/components/ui/button";
import { AssessmentStatusDialog } from "@/features/assessments/components/assessment-status-dialog";
import { AttachmentList } from "@/features/assessments/components/attachment-list";
import {
  GrantExtensionDialog,
  MoveDeadlineDialog,
} from "@/features/assessments/components/deadline-dialogs";
import { BriefText } from "@/features/assessments/components/brief-text";
import { CommentThread } from "@/features/assessments/components/comment-thread";
import { PublishDialog } from "@/features/assessments/components/publish-dialog";
import { ASSESSMENT_STATUS, dueWording, SUBMITTED } from "@/features/assessments/display";
import { getAssessmentDetail, listComments } from "@/features/assessments/queries";
import { ENROLMENT_STATUS } from "@/features/students/display";
import { todayInLondon, toLondonDateTime } from "@/lib/dates";
import { formatDate, formatDateTime, formatFileSize } from "@/lib/format";
import { cursorParam } from "@/lib/paging";
import { cn } from "@/lib/utils";

type Props = PageProps<"/staff/assessments/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const session = await requireStaff();
  const assessment = await getAssessmentDetail((await params).id, session);
  return { title: assessment?.title ?? "Assessment not found" };
}

export default async function AssessmentPage({ params, searchParams }: Props) {
  const session = await requireStaff();
  const { role } = session;
  const assessment = await getAssessmentDetail((await params).id, session);
  if (!assessment) notFound();
  // Tabs are links, so each is a real URL and works without JavaScript.
  const query = await searchParams;
  const requested = query.tab;
  const tab = requested === "work" || requested === "marks" ? requested : "brief";
  // Log pages: `?history=` and `?comments=` hold the cursor (the last entry already seen).
  const historyCursor = cursorParam.parse(query.history);
  const commentsCursor = cursorParam.parse(query.comments);
  const academic = role === "ACADEMIC";
  // Taken before reading the marks: publishing refuses any mark changed after it (409).
  const seenAt = new Date().toISOString();
  const marksheet =
    tab === "marks" && assessment.status !== "DRAFT"
      ? (await getMarksheet(assessment.id))?.map((row) => ({
          ...row,
          statusNote:
            row.status === "ENROLLED" ? null : ENROLMENT_STATUS[row.status].label.toLowerCase(),
        }))
      : null;
  const history = marksheet
    ? await getAssessmentMarkHistory(assessment.id, historyCursor)
    : { events: [], older: null };
  const thread =
    tab === "brief"
      ? await listComments(assessment.id, commentsCursor)
      : { comments: [], earlier: null };

  const awaitingSignOff =
    marksheet?.filter((r) => r.mark?.status === "DRAFT" && !r.mark.signedOffAt).length ?? 0;
  const { submissions, missing, extensions } = assessment;
  // Only extensions still later than the deadline change anything for the student.
  const extendedTo = new Map(
    extensions
      .filter((e) => e.deadline > assessment.deadline)
      .map((e) => [e.student.id, e.deadline]),
  );
  // Who can still hand in, so who an extension could help.
  const extendable = [
    ...missing,
    ...submissions.filter((s) => s.student.status === "ENROLLED").map((s) => s.student),
  ].toSorted((a, b) => a.fullName.localeCompare(b.fullName));
  const late = submissions.filter((s) => s.isLate).length;
  const status = ASSESSMENT_STATUS[assessment.status];
  const deadlinePassed = assessment.deadline < new Date();
  // Student records are the Registry's; academics see names only.
  const canOpen = role === "REGISTRY";

  const studentWork = (
    <>
      <p className="tabular-nums">
        <strong>{submissions.length - late}</strong> on time · <strong>{late}</strong> late ·{" "}
        <strong>{missing.length}</strong> {deadlinePassed ? "missing" : "not submitted yet"}
      </p>

      <section aria-labelledby="submissions-heading" className="flex flex-col gap-3">
        <h2 id="submissions-heading" className="text-lg font-semibold">
          Submissions
        </h2>
        {submissions.length === 0 ? (
          <EmptyState title="Nothing submitted yet" />
        ) : (
          <ul className="divide-border border-border divide-y border-y">
            {submissions.map((s) => {
              const badge = s.isLate ? SUBMITTED.late : SUBMITTED.onTime;
              const inactive = s.student.status !== "ENROLLED";
              return (
                <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <StudentName id={s.student.id} name={s.student.fullName} link={canOpen} />
                    <span className="text-muted-ink text-[14px] tabular-nums">
                      {" "}
                      {s.student.studentNumber}
                      {inactive && `, ${ENROLMENT_STATUS[s.student.status].label.toLowerCase()}`}
                    </span>
                    <p className="text-[14px]">
                      <a
                        href={`/api/submissions/${s.id}/file`}
                        className="text-ledger font-semibold break-all underline-offset-4 hover:underline"
                      >
                        {s.fileName}
                      </a>
                      <span className="text-muted-ink">
                        {" "}
                        {formatFileSize(s.sizeBytes)} · {formatDateTime(s.submittedAt)}
                        {s.attemptCount > 1 && ` · version ${s.attemptCount}`}
                        <Extended to={extendedTo.get(s.student.id)} />
                      </span>
                    </p>
                  </div>
                  <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="missing-heading" className="flex flex-col gap-3">
        <h2 id="missing-heading" className="text-lg font-semibold">
          {deadlinePassed ? "Missing" : "Not submitted yet"}
        </h2>
        {missing.length === 0 ? (
          <p className="text-muted-ink">Every enrolled student on the programme has submitted.</p>
        ) : (
          <ul className="divide-border border-border divide-y border-y">
            {missing.map((m) => (
              <li key={m.id} className="py-2">
                <StudentName id={m.id} name={m.fullName} link={canOpen} />
                <span className="text-muted-ink text-[14px] tabular-nums">
                  {" "}
                  {m.studentNumber}
                  <Extended to={extendedTo.get(m.id)} />
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-muted-ink text-[14px]">
          Enrolled students on {assessment.module.programme.code} who joined before the deadline.
          Deferred and withdrawn students aren’t expected to submit.
        </p>
      </section>

      <section aria-labelledby="extensions-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="extensions-heading" className="text-lg font-semibold">
            Extensions
          </h2>
          {academic && assessment.status !== "DRAFT" && extendable.length > 0 && (
            <GrantExtensionDialog id={assessment.id} students={extendable} />
          )}
        </div>
        {extensions.length === 0 ? (
          <p className="text-muted-ink">No extensions.</p>
        ) : (
          <ul className="divide-border border-border divide-y border-y">
            {extensions.map((e) => (
              <li key={e.id} className="py-3">
                <StudentName id={e.student.id} name={e.student.fullName} link={canOpen} />
                <span className="text-muted-ink text-[14px] tabular-nums">
                  {" "}
                  {e.student.studentNumber}
                </span>
                <p className="text-[14px] tabular-nums">
                  Until {formatDateTime(e.deadline)}
                  {e.deadline <= assessment.deadline && (
                    <span className="text-muted-ink"> (the deadline is now later)</span>
                  )}
                </p>
                {e.reason && <p className="text-[14px] break-words">{e.reason}</p>}
                <p className="text-muted-ink text-[14px]">
                  Granted by {e.grantedBy.name} on {formatDate(e.grantedAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/staff/assessments"
        className="text-ledger w-fit font-semibold underline-offset-4 hover:underline"
      >
        All assessments
      </Link>

      <RecordHeader
        number={assessment.module.code}
        name={assessment.title}
        fields={[
          { label: "Module", value: assessment.module.title },
          { label: "Programme", value: assessment.module.programme.code },
          {
            label: "Weight",
            value: assessment.weight === null ? "Not set" : `${assessment.weight}% of the module`,
          },
          {
            label: "Deadline (UK time)",
            value: `${formatDateTime(assessment.deadline)}${assessment.status === "OPEN" ? `, ${dueWording(assessment.deadline).toLowerCase()}` : ""}`,
          },
          { label: "Status", value: <StatusBadge tone={status.tone}>{status.label}</StatusBadge> },
        ]}
        actions={
          academic && (
            <>
              <Link
                href={`/staff/assessments/${assessment.id}/edit`}
                className={buttonVariants({ variant: "outline", className: "bg-background" })}
              >
                Edit brief
              </Link>
              {assessment.status === "DRAFT" ? (
                <PublishDialog
                  id={assessment.id}
                  title={assessment.title}
                  programme={assessment.module.programme.code}
                />
              ) : (
                <>
                  <MoveDeadlineDialog
                    id={assessment.id}
                    current={toLondonDateTime(assessment.deadline)}
                  />
                  <AssessmentStatusDialog id={assessment.id} status={assessment.status} />
                </>
              )}
            </>
          )
        }
      />

      {assessment.status === "DRAFT" && (
        <p className="text-muted-ink -mt-4">Draft. Students can’t see this yet.</p>
      )}
      {assessment.deadlineMovedAt && (
        <p className="text-muted-ink -mt-4">
          Deadline moved on {formatDate(assessment.deadlineMovedAt)} by{" "}
          {assessment.deadlineMovedBy?.name}. Students see this date.
        </p>
      )}

      <nav aria-label="Assessment" className="border-border flex gap-6 border-b">
        <TabLink href={`/staff/assessments/${assessment.id}`} current={tab === "brief"}>
          Brief
        </TabLink>
        <TabLink href={`/staff/assessments/${assessment.id}?tab=work`} current={tab === "work"}>
          Student work{" "}
          <span className="text-muted-ink font-normal tabular-nums">
            ({submissions.length} of {submissions.length + missing.length})
          </span>
        </TabLink>
        <TabLink href={`/staff/assessments/${assessment.id}?tab=marks`} current={tab === "marks"}>
          Marks
        </TabLink>
      </nav>

      {tab === "brief" ? (
        <div className="flex flex-col gap-8">
          <section aria-labelledby="brief-heading" className="flex flex-col gap-3">
            <h2 id="brief-heading" className="sr-only">
              Brief
            </h2>
            {assessment.briefUpdatedAt && (
              <p className="text-muted-ink text-[14px]">
                Updated {formatDate(assessment.briefUpdatedAt)}, after publishing. Students see this
                date.
              </p>
            )}
            {assessment.instructions ? (
              <BriefText text={assessment.instructions} />
            ) : (
              <p className="text-muted-ink">
                No instructions yet.
                {academic && (
                  <>
                    {" "}
                    <Link
                      href={`/staff/assessments/${assessment.id}/edit`}
                      className="text-ledger font-semibold underline underline-offset-4"
                    >
                      Write the brief
                    </Link>
                    .
                  </>
                )}
              </p>
            )}
          </section>
          <section aria-labelledby="files-heading" className="flex flex-col gap-3">
            <h2 id="files-heading" className="text-lg font-semibold">
              Files for students
            </h2>
            {assessment.attachments.length > 0 ? (
              <AttachmentList files={assessment.attachments} />
            ) : (
              <p className="text-muted-ink">No files.</p>
            )}
          </section>
          <CommentThread
            assessmentId={assessment.id}
            comments={thread.comments}
            canPost={academic && assessment.status !== "DRAFT"}
            earlierHref={
              thread.earlier
                ? `/staff/assessments/${assessment.id}?comments=${thread.earlier}#comments-heading`
                : undefined
            }
            newestHref={commentsCursor && `/staff/assessments/${assessment.id}#comments-heading`}
            closedNote={
              assessment.status === "DRAFT"
                ? "Comments open once the assessment is published."
                : role === "REGISTRY"
                  ? "The Registry can read comments but not post them."
                  : undefined
            }
          />
        </div>
      ) : tab === "work" ? (
        studentWork
      ) : assessment.status === "DRAFT" ? (
        <p className="text-muted-ink">Publish the assessment before entering marks.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {role === "REGISTRY" && awaitingSignOff > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>
                {awaitingSignOff === 1
                  ? "1 mark is waiting for exam board sign-off. Once you record it, the academic can publish it."
                  : `${awaitingSignOff} marks are waiting for exam board sign-off. Once you record it, the academic can publish them.`}
              </p>
              <SignOffDialog
                assessmentId={assessment.id}
                count={awaitingSignOff}
                seenAt={seenAt}
                today={todayInLondon().toISOString().slice(0, 10)}
              />
            </div>
          )}
          <Marksheet
            assessmentId={assessment.id}
            editable={academic}
            rows={marksheet ?? []}
            seenAt={seenAt}
          />
          <section aria-labelledby="history-heading" className="mt-4 flex flex-col gap-3">
            <h2 id="history-heading" className="text-lg font-semibold">
              History
            </h2>
            {history.events.length === 0 ? (
              <p className="text-muted-ink">No marks entered yet.</p>
            ) : (
              <MarkHistory events={history.events} />
            )}
            <CursorPagination
              newestHref={
                historyCursor && `/staff/assessments/${assessment.id}?tab=marks#history-heading`
              }
              olderHref={
                history.older
                  ? `/staff/assessments/${assessment.id}?tab=marks&history=${history.older}#history-heading`
                  : undefined
              }
            />
          </section>
        </div>
      )}
    </div>
  );
}

function TabLink({
  href,
  current,
  children,
}: {
  href: string;
  current: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "-mb-px border-b-2 py-2 font-semibold",
        current ? "border-ledger" : "text-muted-ink hover:text-foreground border-transparent",
      )}
    >
      {children}
    </Link>
  );
}

function StudentName({ id, name, link }: { id: string; name: string; link: boolean }) {
  if (!link) return <span className="font-semibold">{name}</span>;
  return (
    <Link
      href={`/staff/students/${id}`}
      className="font-semibold underline-offset-4 hover:underline"
    >
      {name}
    </Link>
  );
}

/** "· extended to 18 Dec 2026, 12:00" after a student's details, if they have an extension. */
function Extended({ to }: { to: Date | undefined }) {
  return to ? <> · extended to {formatDateTime(to)}</> : null;
}
