import type { Metadata } from "next";
import { Pagination } from "@/components/shared/pagination";
import { requireStaff } from "@/features/auth/guards";
import { NewModuleDialog } from "@/features/modules/components/new-module-dialog";
import { listModules } from "@/features/modules/queries";
import { listProgrammes } from "@/features/students/queries";
import { formatDate } from "@/lib/format";
import { pageParam } from "@/lib/paging";

export const metadata: Metadata = { title: "Modules" };

/** The Registry adds modules to programmes here; tutors are assigned on the Accounts page. */
export default async function ModulesPage({ searchParams }: PageProps<"/staff/modules">) {
  await requireStaff("REGISTRY");
  const page = pageParam.parse((await searchParams).page);
  const [{ modules, ...paging }, programmes] = await Promise.all([
    listModules(page),
    listProgrammes(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Modules</h1>
          <p className="text-muted-ink mt-1">
            Each module belongs to one programme. Assign its tutors on the Accounts page.
          </p>
        </div>
        <NewModuleDialog programmes={programmes} />
      </div>

      <ul className="divide-border border-border divide-y border-y">
        {modules.map((m) => (
          <li key={m.id} className="flex flex-col gap-1 py-4">
            <p className="font-semibold">
              {m.code} {m.title}
            </p>
            <p className="text-muted-ink">
              {m.programme.name} ({m.programme.code}) · {m.credits} credits ·{" "}
              {m._count.assessments === 1 ? "1 assessment" : `${m._count.assessments} assessments`}
            </p>
            <p className={m.tutors.length ? "text-[14px]" : "text-red-ink text-[14px]"}>
              {m.tutors.length
                ? `Taught by ${m.tutors.map((t) => t.user.name).join(", ")}.`
                : "No tutor yet: assign one on the Accounts page."}
            </p>
            <p className="text-muted-ink text-[14px]">
              {m.createdBy
                ? `Added ${formatDate(m.createdAt)} by ${m.createdBy.name}.`
                : "Added before this was recorded."}
            </p>
          </li>
        ))}
      </ul>
      <Pagination
        {...paging}
        hrefFor={(n) => (n > 1 ? `/staff/modules?page=${n}` : "/staff/modules")}
      />
    </div>
  );
}
