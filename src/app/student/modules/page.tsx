import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { listStudentAssessments } from "@/features/assessments/queries";
import { requireStudent } from "@/features/auth/guards";
import { listStudentModules } from "@/features/modules/queries";
import { ModuleMark } from "@/features/results/components/results-summary";
import { getMyResults } from "@/features/results/queries";

export const metadata: Metadata = { title: "My modules" };

/** The modules of the student's programme: what's left to hand in, or the module mark so far. */
export default async function StudentModulesPage() {
  const { studentId } = await requireStudent();
  const [modules, { student, assessments }, results] = await Promise.all([
    listStudentModules(studentId),
    listStudentAssessments(studentId),
    getMyResults(studentId),
  ]);
  const enrolled = student.status === "ENROLLED";

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">My modules</h1>
      {modules.length === 0 ? (
        <EmptyState title="No modules yet">Your programme’s modules appear here.</EmptyState>
      ) : (
        <ul className="divide-border border-border divide-y border-y">
          {modules.map((m) => {
            const toDo = enrolled
              ? assessments.filter(
                  (a) => a.module.id === m.id && a.status === "OPEN" && !a.submission,
                ).length
              : 0;
            const result = results.summary.modules.find((r) => r.id === m.id)?.result;
            return (
              <li key={m.id} className="relative flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  {/* The link's ::after covers the row, so the whole row opens the module. */}
                  <Link
                    href={`/student/modules/${m.id}`}
                    className="focus-visible:after:outline-ring font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2"
                  >
                    {m.code} {m.title}
                  </Link>
                  <p className="text-muted-ink text-[14px]">
                    {m.credits} credits
                    {m.tutors.length > 0 && ` · ${m.tutors.map((t) => t.user.name).join(", ")}`}
                  </p>
                  {toDo > 0 && (
                    <p className="text-amber-ink text-[14px] font-semibold">{toDo} to hand in</p>
                  )}
                </div>
                {result && <ModuleMark result={result} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
