import Link from "next/link";
import { CLASSIFICATION_LABEL } from "@/features/results/display";
import type { ModuleMarks as Marks } from "@/features/results/queries";
import { ENROLMENT_STATUS } from "@/features/students/display";

const NOT_RELEASED = { DRAFT: "not published", WITHHELD: "withheld" } as const;

/**
 * A module's students against its assessments: each saved mark, and the working module
 * mark. Drafts have no marks yet, so they get no column (their weights still count).
 */
export function ModuleMarks({
  marks: { assessments, students },
  linkStudents,
}: {
  marks: Marks;
  /** The Registry opens student records; academics see names only. */
  linkStudents: boolean;
}) {
  const columns = assessments.flatMap((a, i) => (a.status === "DRAFT" ? [] : [{ ...a, i }]));
  const weights = assessments.reduce((sum, a) => sum + (a.weight ?? 0), 0);
  const unweighted = assessments.some((a) => a.weight === null);

  if (students.length === 0) return <p className="text-muted-ink">No students on this module.</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="border-border overflow-x-auto border-y">
        <table className="w-full min-w-[560px] border-collapse text-[14px]">
          <thead className="bg-shelf text-left">
            <tr className="border-border border-b">
              <th scope="col" className="bg-shelf sticky left-0 px-3 py-2 font-semibold">
                Student
              </th>
              {columns.map((a) => (
                <th key={a.id} scope="col" className="px-3 py-2 align-bottom font-semibold">
                  {a.title}
                  <span className="text-muted-ink block font-normal">
                    {a.weight === null ? "weight not set" : `${a.weight}%`}
                  </span>
                </th>
              ))}
              <th scope="col" className="px-3 py-2 align-bottom font-semibold">
                Module mark
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id} className="border-border border-b">
                <th
                  scope="row"
                  className="bg-background sticky left-0 px-3 py-2 text-left font-normal"
                >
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
                  <span className="text-muted-ink tabular-nums">
                    {s.studentNumber}
                    {s.status !== "ENROLLED" &&
                      `, ${ENROLMENT_STATUS[s.status].label.toLowerCase()}`}
                  </span>
                </th>
                {columns.map((a) => {
                  const mark = s.marks[a.i];
                  return (
                    <td key={a.id} className="px-3 py-2 tabular-nums">
                      {mark ? (
                        <>
                          {mark.score}
                          {mark.status !== "PUBLISHED" && (
                            <span className="text-muted-ink block">
                              {NOT_RELEASED[mark.status]}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-muted-ink" aria-label="No mark">
                          –
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="px-3 py-2 tabular-nums">
                  {s.result.complete ? (
                    <>
                      <span className="font-semibold">{s.result.mark}</span>{" "}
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
      </div>
      <p className="text-muted-ink text-[14px]">
        Working marks: every saved mark counts, published or not. A module mark needs a mark for
        every assessment, with weights adding up to 100%
        {weights !== 100 || unweighted
          ? ` (they add up to ${weights}%${unweighted ? " and some aren’t set" : ""}, so there’s no module mark yet).`
          : "."}{" "}
        Pass from 40, Merit from 60, Distinction from 70.
      </p>
    </div>
  );
}
