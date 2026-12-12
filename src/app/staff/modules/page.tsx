import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { requireStaff } from "@/features/auth/guards";
import { NewModuleDialog } from "@/features/modules/components/new-module-dialog";
import { listModules } from "@/features/modules/queries";
import { listProgrammes } from "@/features/students/queries";
import { formatDate } from "@/lib/format";
import { pageParam } from "@/lib/paging";

export const metadata: Metadata = { title: "Modules" };

/**
 * The way into everything about a module. The Registry sees and adds every module (tutors
 * are assigned on the Accounts page); an academic sees the modules they teach.
 */
export default async function ModulesPage({ searchParams }: PageProps<"/staff/modules">) {
  const staff = await requireStaff();
  const registry = staff.role === "REGISTRY";
  const page = pageParam.parse((await searchParams).page);
  const [{ modules, ...paging }, programmes] = await Promise.all([
    listModules(staff, page),
    registry ? listProgrammes() : [],
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{registry ? "Modules" : "My modules"}</h1>
          <p className="text-muted-ink mt-1">
            {registry
              ? "Each module belongs to one programme. Assign its tutors on the Accounts page."
              : "Open a module for its assessments, students, marks and questions."}
          </p>
        </div>
        {registry && <NewModuleDialog programmes={programmes} />}
      </div>

      {modules.length === 0 ? (
        <EmptyState title={registry ? "No modules yet" : "You aren’t assigned to any modules yet"}>
          {registry
            ? "Add one with New module."
            : "The Registry assigns academics to modules. Once they add you, your modules appear here."}
        </EmptyState>
      ) : (
        <ul className="divide-border border-border divide-y border-y">
          {modules.map((m) => (
            <li key={m.id} className="hover:bg-hover relative flex flex-col gap-1 px-1 py-4">
              {/* The link's ::after covers the row, so the row is one big target. */}
              <Link
                href={`/staff/modules/${m.id}`}
                className="focus-visible:after:outline-ring w-fit font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2"
              >
                {m.code} {m.title}
              </Link>
              <p className="text-muted-ink">
                {m.programme.name} ({m.programme.code}) · {m.credits} credits ·{" "}
                {m._count.assessments === 1
                  ? "1 assessment"
                  : `${m._count.assessments} assessments`}
              </p>
              <p className={m.tutors.length ? "text-[14px]" : "text-red-ink text-[14px]"}>
                {m.tutors.length
                  ? `Taught by ${m.tutors.map((t) => t.user.name).join(", ")}.`
                  : "No tutor yet: assign one on the Accounts page."}
              </p>
              {registry && (
                <p className="text-muted-ink text-[14px]">
                  {m.createdBy
                    ? `Added ${formatDate(m.createdAt)} by ${m.createdBy.name}.`
                    : "Added before this was recorded."}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination
        {...paging}
        hrefFor={(n) => (n > 1 ? `/staff/modules?page=${n}` : "/staff/modules")}
      />
    </div>
  );
}
