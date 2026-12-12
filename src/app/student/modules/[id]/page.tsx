import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordHeader } from "@/components/shared/record-header";
import { StudentAssessments } from "@/features/assessments/components/student-assessments";
import { listModuleComments, listStudentAssessments } from "@/features/assessments/queries";
import { requireStudent } from "@/features/auth/guards";
import { ModuleQuestions } from "@/features/modules/components/module-questions";
import { getStudentModule } from "@/features/modules/queries";
import { ModuleMark } from "@/features/results/components/results-summary";
import { CLASSIFICATION_LABEL } from "@/features/results/display";
import { getMyResults } from "@/features/results/queries";
import { classify } from "@/features/results/rules";
import { cursorParam } from "@/lib/paging";

type Props = PageProps<"/student/modules/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { studentId } = await requireStudent();
  const mod = await getStudentModule(studentId, (await params).id);
  return { title: mod ? `${mod.code} ${mod.title}` : "Module not found" };
}

/** One module of the student's programme: its assessments, their marks and its questions. */
export default async function StudentModulePage({ params, searchParams }: Props) {
  const { studentId } = await requireStudent();
  const mod = await getStudentModule(studentId, (await params).id);
  if (!mod) notFound();
  // `?before=` holds the cursor for older questions (the last one already seen).
  const cursor = cursorParam.parse((await searchParams).before);
  const base = `/student/modules/${mod.id}`;
  const [assessments, { published, withheld, summary }, questions] = await Promise.all([
    listStudentAssessments(studentId, mod.id),
    getMyResults(studentId, mod.id),
    listModuleComments(mod.id, { studentId }, cursor),
  ]);
  const result = summary.modules.find((m) => m.id === mod.id)?.result;

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/student/modules"
        className="text-ledger w-fit font-semibold underline-offset-4 hover:underline"
      >
        My modules
      </Link>

      <RecordHeader
        number={mod.code}
        name={mod.title}
        fields={[
          { label: "Credits", value: mod.credits },
          { label: "Tutors", value: mod.tutors.map((t) => t.user.name).join(", ") || "None yet" },
        ]}
      />

      <section aria-labelledby="assessments-heading" className="flex flex-col gap-3">
        <h2 id="assessments-heading" className="text-lg font-semibold">
          Assessments
        </h2>
        <p className="text-muted-ink">Deadlines are UK time.</p>
        <StudentAssessments {...assessments} />
      </section>

      <section aria-labelledby="results-heading" className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <h2 id="results-heading" className="text-lg font-semibold">
            Results
          </h2>
          {result && <ModuleMark result={result} />}
        </div>
        {withheld > 0 && (
          <p
            role="status"
            className="border-red-ink text-red-ink border-l-4 py-1 pl-3 font-semibold"
          >
            {withheld === 1 ? "One result is" : `${withheld} results are`} withheld. Contact the
            Registry to find out why.
          </p>
        )}
        {published.length === 0 ? (
          withheld === 0 && <p className="text-muted-ink">No marks published yet.</p>
        ) : (
          <ul className="divide-border border-border divide-y border-y">
            {published.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-4 py-3">
                <Link
                  href={`/student/assessments/${m.assessment.id}`}
                  className="min-w-0 font-semibold underline-offset-4 hover:underline"
                >
                  {m.assessment.title}
                </Link>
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
          Pass from 40, Merit from 60, Distinction from 70. The module mark is the weighted average
          of its assessments, once all are published.
        </p>
      </section>

      <ModuleQuestions
        comments={questions.comments}
        assessmentHref={(id) => `/student/assessments/${id}`}
        newestHref={cursor && `${base}#questions-heading`}
        olderHref={
          questions.older ? `${base}?before=${questions.older}#questions-heading` : undefined
        }
      />
    </div>
  );
}
