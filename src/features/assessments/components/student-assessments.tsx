import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  dueWording,
  groupStudentAssessments,
  STUDENT_GROUP_TITLE,
  studentAssessmentBadge,
} from "../display";
import type { listStudentAssessments } from "../queries";

type Props = Awaited<ReturnType<typeof listStudentAssessments>>;

/** A student's assessments grouped by what to do first; each opens its own page. */
export function StudentAssessments({ student, assessments }: Props) {
  if (assessments.length === 0) {
    return (
      <EmptyState title="No assessments yet">
        Your tutors’ assessments appear here once they’re published.
      </EmptyState>
    );
  }
  const now = new Date();
  const enrolled = student.status === "ENROLLED";

  return (
    <div className="flex flex-col gap-8">
      {groupStudentAssessments(assessments, now).map(({ group, items }) => (
        <section key={group} aria-labelledby={`${group}-heading`} className="flex flex-col gap-2">
          <h2 id={`${group}-heading`} className="text-lg font-semibold">
            {STUDENT_GROUP_TITLE[group]}{" "}
            <span className="text-muted-ink font-normal tabular-nums">({items.length})</span>
          </h2>
          <ul className="divide-border border-border divide-y border-y">
            {items.map((a) => {
              const badge = studentAssessmentBadge(a, enrolled, now);
              return (
                <li key={a.id} className="relative flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    {/* The link's ::after covers the row, so the whole row opens the assessment. */}
                    <Link
                      href={`/student/assessments/${a.id}`}
                      className="focus-visible:after:outline-ring font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2"
                    >
                      {a.title}
                    </Link>
                    <p className="text-muted-ink text-[14px]">
                      {a.module.code} {a.module.title}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                    <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                    {!a.submission && a.status === "OPEN" && (
                      <span className="text-muted-ink text-[14px]">
                        {dueWording(a.deadline, now)}
                        {a.extended && " (extended)"}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
