import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AttachmentsEditor } from "@/features/assessments/components/attachments-editor";
import { BriefEditor } from "@/features/assessments/components/brief-editor";
import { getAssessmentDetail, listModules } from "@/features/assessments/queries";
import { MAX_ATTACHMENTS } from "@/features/assessments/service";
import { requireStaff } from "@/features/auth/guards";
import { toLondonDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Edit brief" };

/** Academics write the brief here: text saved together, files added and removed one by one. */
export default async function EditBriefPage({ params }: PageProps<"/staff/assessments/[id]/edit">) {
  const session = await requireStaff("ACADEMIC");
  const id = (await params).id;
  const [assessment, modules] = await Promise.all([
    getAssessmentDetail(id, session),
    listModules(session),
  ]);
  if (!assessment) notFound();
  const draft = assessment.status === "DRAFT";

  return (
    <div className="flex max-w-[860px] flex-col gap-8">
      <Link
        href={`/staff/assessments/${id}`}
        className="text-ledger w-fit font-semibold underline-offset-4 hover:underline"
      >
        Back to the assessment
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Edit brief</h1>
        <p className="text-muted-ink mt-1">
          {draft
            ? "A draft: students can’t see it until you publish it."
            : "Students can see this. Saving shows them an “Updated” date."}
        </p>
      </div>

      <BriefEditor
        id={id}
        title={assessment.title}
        instructions={assessment.instructions}
        weight={assessment.weight}
        draft={
          draft
            ? {
                moduleId: assessment.moduleId,
                deadline: toLondonDateTime(assessment.deadline),
                modules,
              }
            : null
        }
      />

      <section aria-labelledby="files-heading" className="flex flex-col gap-3">
        <h2 id="files-heading" className="text-lg font-semibold">
          Files for students
        </h2>
        <AttachmentsEditor
          assessmentId={id}
          files={assessment.attachments}
          max={MAX_ATTACHMENTS}
          published={!draft}
        />
      </section>
    </div>
  );
}
