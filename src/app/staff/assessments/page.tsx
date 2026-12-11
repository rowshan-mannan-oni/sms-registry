import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { requireStaff } from "@/features/auth/guards";
import { NewAssessmentDialog } from "@/features/assessments/components/new-assessment-dialog";
import { ASSESSMENT_STATUS, dueWording } from "@/features/assessments/display";
import { listAssessments, listModules } from "@/features/assessments/queries";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Assessments" };

export default async function AssessmentsPage() {
  const session = await requireStaff();
  const { role } = session;
  const [assessments, modules] = await Promise.all([
    listAssessments(session),
    listModules(session),
  ]);
  const unassigned = role === "ACADEMIC" && modules.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Assessments</h1>
        {role === "ACADEMIC" && !unassigned && <NewAssessmentDialog modules={modules} />}
      </div>

      {assessments.length === 0 ? (
        <EmptyState
          title={unassigned ? "You aren’t assigned to any modules yet" : "No assessments yet"}
        >
          {unassigned
            ? "The Registry assigns academics to modules. Once they add you, your modules’ assessments appear here."
            : role === "ACADEMIC"
              ? "Create one, write the brief, then publish it to students."
              : "Academic staff create them."}
        </EmptyState>
      ) : (
        <ul className="divide-border border-border divide-y border-y">
          {assessments.map((a) => {
            const status = ASSESSMENT_STATUS[a.status];
            return (
              <li
                key={a.id}
                className={cn(
                  "hover:bg-hover relative flex flex-wrap items-center gap-x-6 gap-y-1 px-1 py-3",
                  a.status === "CLOSED" && "text-muted-ink",
                )}
              >
                <div className="min-w-0 flex-1 basis-64">
                  {/* The link's ::after covers the row, so the row is one big target. */}
                  <Link
                    href={`/staff/assessments/${a.id}`}
                    className="focus-visible:after:outline-ring font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2"
                  >
                    {a.title}
                  </Link>
                  <p className="text-muted-ink text-[14px]">
                    {a.module.code} {a.module.title} ({a.module.programme.code}) · Deadline{" "}
                    {formatDateTime(a.deadline)}
                    {a.status === "OPEN" && `, ${dueWording(a.deadline).toLowerCase()}`}
                  </p>
                </div>
                <p className="text-[14px] tabular-nums">
                  {a.status === "DRAFT"
                    ? "Not published yet"
                    : `${a.onTime} on time · ${a.late} late`}
                </p>
                <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
