import { CLASSIFICATION_LABEL } from "../display";
import type { ResultsSummary as Summary } from "../queries";
import type { ModuleResult } from "../rules";

/** The degree result so far, then each module of the programme: its mark, or how far along it is. */
export function ResultsSummary({ summary: { modules, degree } }: { summary: Summary }) {
  return (
    <div className="flex flex-col gap-3">
      <DegreeResult degree={degree} />

      <ul className="divide-border border-border divide-y border-y">
        {modules.map((m) => (
          <li key={m.code} className="flex items-start justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold">
                {m.code} {m.title}
              </p>
              <p className="text-muted-ink text-[14px]">{m.credits} credits</p>
            </div>
            <ModuleMark result={m.result} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The overall (degree) result so far, or that no module is complete yet. */
export function DegreeResult({ degree }: { degree: Summary["degree"] }) {
  return (
    <div className="border-border border-l-4 py-1 pl-3">
      {degree ? (
        <>
          <p className="font-semibold">
            Overall: <span className="tabular-nums">{degree.mark}</span>{" "}
            {CLASSIFICATION_LABEL[degree.classification]}
          </p>
          <p className="text-muted-ink text-[14px]">
            {degree.failed.length > 0
              ? `Every module must be passed. Not passed yet: ${degree.failed.join(", ")}.`
              : degree.credits < degree.totalCredits
                ? `Provisional: from ${degree.credits} of ${degree.totalCredits} credits.`
                : `From all ${degree.totalCredits} credits.`}
          </p>
        </>
      ) : (
        <p className="text-muted-ink">Overall: no module is complete yet.</p>
      )}
    </div>
  );
}

/** A module's mark and class, or how much of it is marked so far. */
export function ModuleMark({ result }: { result: ModuleResult }) {
  return result.complete ? (
    <p className="shrink-0 text-right tabular-nums">
      <span className="block text-lg font-semibold">{result.mark}</span>
      <span className="text-muted-ink text-[14px]">
        {CLASSIFICATION_LABEL[result.classification]}
      </span>
    </p>
  ) : (
    <p className="text-muted-ink shrink-0 text-right text-[14px]">
      <span className="block">In progress</span>
      <span className="tabular-nums">{result.released}%</span> of marks counted
    </p>
  );
}
