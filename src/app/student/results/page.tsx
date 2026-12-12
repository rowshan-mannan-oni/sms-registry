import type { Metadata } from "next";
import { EmptyState } from "@/components/shared/empty-state";
import { requireStudent } from "@/features/auth/guards";
import { ResultsSummary } from "@/features/results/components/results-summary";
import { CLASSIFICATION_LABEL } from "@/features/results/display";
import { getMyResults } from "@/features/results/queries";
import { classify } from "@/features/results/rules";

export const metadata: Metadata = { title: "My results" };

/** Published marks only. Withheld ones are mentioned, never explained; drafts don't exist here. */
export default async function StudentResultsPage() {
  const { studentId } = await requireStudent();
  const { published, withheld, summary } = await getMyResults(studentId);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">My results</h1>

      {withheld > 0 && (
        <p role="status" className="border-red-ink text-red-ink border-l-4 py-1 pl-3 font-semibold">
          {withheld === 1 ? "One result is" : `${withheld} results are`} withheld. Contact the
          Registry to find out why.
        </p>
      )}

      <section aria-labelledby="modules-heading" className="flex flex-col gap-3">
        <h2 id="modules-heading" className="text-lg font-semibold">
          Modules
        </h2>
        <ResultsSummary summary={summary} />
      </section>

      <h2 className="text-lg font-semibold">Marks</h2>
      {published.length === 0 ? (
        withheld === 0 && (
          <EmptyState title="No results published yet">
            Your marks appear here once the Registry publishes them.
          </EmptyState>
        )
      ) : (
        <ul className="divide-border border-border divide-y border-y">
          {published.map((m) => (
            <li key={m.id} className="flex items-start justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{m.assessment.title}</p>
                <p className="text-muted-ink text-[14px]">
                  {m.assessment.module.code} {m.assessment.module.title}
                </p>
              </div>
              <p className="shrink-0 text-right tabular-nums">
                <span className="block text-lg font-semibold">{m.score}</span>
                <span className="text-muted-ink text-[14px]">
                  {CLASSIFICATION_LABEL[classify(m.score)]}
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted-ink text-[14px]">
        Pass from 40, Merit from 60, Distinction from 70. A module mark is the weighted average of
        its assessments, once all are published; the overall result weights modules by credits.
      </p>
    </div>
  );
}
