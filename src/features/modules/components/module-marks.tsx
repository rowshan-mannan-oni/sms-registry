import Link from "next/link";
import { CLASSIFICATION_LABEL } from "@/features/results/display";
import type { ModuleMarks as Marks } from "@/features/results/queries";
import { ENROLMENT_STATUS } from "@/features/students/display";

const NOT_RELEASED = { DRAFT: "unpublished", WITHHELD: "withheld" } as const;

/**
 * A module's students and their marks: three fixed columns, so it never grows sideways.
 * Each assessment gets a short label (A1, A2…) explained in the key; a student's marks
 * wrap inside their row. Drafts have no marks yet, so they get no label (their weights
 * still count towards the module mark).
 */
export function ModuleMarks({
  marks: { assessments, students },
  linkStudents,
}: {
  marks: Marks;
  /** The Registry opens student records; academics see names only. */
  linkStudents: boolean;
}) {
  const labelled = assessments
    .map((a, i) => ({ ...a, i }))
    .filter((a) => a.status !== "DRAFT")
    .map((a, n) => ({ ...a, label: `A${n + 1}` }));
  const weights = assessments.reduce((sum, a) => sum + (a.weight ?? 0), 0);
  const unweighted = assessments.some((a) => a.weight === null);

  if (students.length === 0) return <p className="text-muted-ink">No students on this module.</p>;
  return (
    <div className="flex flex-col gap-4">
      {labelled.length > 0 && (
        <section aria-labelledby="key-heading" className="flex flex-col gap-1">
          <h2 id="key-heading" className="font-semibold">
            Assessments
          </h2>
          <ul className="text-[14px]">
            {labelled.map((a) => (
              <li key={a.id}>
                <span className="font-semibold tabular-nums">{a.label}</span> {a.title}
                <span className="text-muted-ink">
                  , {a.weight === null ? "weight not set" : `${a.weight}%`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <table className="border-border w-full border-collapse border-y text-[14px]">
        <thead className="bg-shelf text-left">
          <tr className="border-border border-b">
            <th scope="col" className="px-3 py-2 font-semibold">
              Student
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Marks
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold whitespace-nowrap">
              Module mark
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id} className="border-border border-b align-top">
              <th scope="row" className="px-3 py-2 text-left font-normal">
                {linkStudents ? (
                  <Link
                    href={`/staff/students/${s.id}`}
                    className="block font-semibold underline-offset-4 hover:underline"
                  >
                    {s.fullName}
                  </Link>
                ) : (
                  <span className="block font-semibold">{s.fullName}</span>
                )}
                <span className="text-muted-ink whitespace-nowrap tabular-nums">
                  {s.studentNumber}
                  {s.status !== "ENROLLED" && `, ${ENROLMENT_STATUS[s.status].label.toLowerCase()}`}
                </span>
              </th>
              <td className="px-3 py-2">
                <ul className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                  {labelled.map((a) => {
                    const mark = s.marks[a.i];
                    return (
                      <li key={a.id}>
                        <span className="text-muted-ink" aria-hidden>
                          {a.label}
                        </span>
                        <span className="sr-only">{a.title}:</span>{" "}
                        {mark ? (
                          <>
                            <span className="font-semibold">{mark.score}</span>
                            {mark.status !== "PUBLISHED" && (
                              <span className="text-muted-ink"> ({NOT_RELEASED[mark.status]})</span>
                            )}
                          </>
                        ) : (
                          <span className="text-muted-ink">
                            <span aria-hidden>–</span>
                            <span className="sr-only">no mark</span>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {s.result.complete ? (
                  <>
                    <span className="block font-semibold">{s.result.mark}</span>
                    {CLASSIFICATION_LABEL[s.result.classification]}
                  </>
                ) : (
                  <span className="text-muted-ink">{s.result.released}% marked</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-muted-ink text-[14px]">
        Working marks: every saved mark counts, published or not. A module mark needs a mark for
        every assessment, with weights adding up to 100%
        {weights !== 100 || unweighted
          ? ` (they add up to ${weights}%${unweighted ? " and some aren’t set" : ""}, so there’s no module mark yet).`
          : "."}{" "}
        Each assessment’s Marks tab has the full marksheet. Pass from 40, Merit from 60, Distinction
        from 70.
      </p>
    </div>
  );
}
