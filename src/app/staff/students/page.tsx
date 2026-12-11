import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { buttonVariants } from "@/components/ui/button";
import { requireStaff } from "@/features/auth/guards";
import { StudentFilters } from "@/features/students/components/student-filters";
import { StudentTable } from "@/features/students/components/student-table";
import { listProgrammes, listSessions, listStudents } from "@/features/students/queries";
import { studentFiltersSchema } from "@/features/students/schemas";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage({ searchParams }: PageProps<"/staff/students">) {
  await requireStaff("REGISTRY");
  const filters = studentFiltersSchema.parse(await searchParams);
  const [result, programmes, sessions] = await Promise.all([
    listStudents(filters),
    listProgrammes(),
    listSessions(),
  ]);
  const filtered = Boolean(filters.q || filters.programme || filters.status || filters.year);

  const hrefFor = (page: number) => {
    const params = new URLSearchParams();
    for (const key of ["q", "programme", "status", "year"] as const) {
      if (filters[key]) params.set(key, filters[key]);
    }
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return query ? `/staff/students?${query}` : "/staff/students";
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Students</h1>
        <Link href="/staff/students/new" className={buttonVariants()}>
          Enrol student
        </Link>
      </div>

      <StudentFilters filters={filters} programmes={programmes} sessions={sessions} />

      {result.total === 0 ? (
        filtered ? (
          <EmptyState title="No students match these filters.">
            <Link
              href="/staff/students"
              className="text-ledger font-semibold underline underline-offset-4"
            >
              Clear the filters
            </Link>{" "}
            or try part of a name, student number or email.
          </EmptyState>
        ) : (
          <EmptyState title="No students yet.">
            <Link
              href="/staff/students/new"
              className="text-ledger font-semibold underline underline-offset-4"
            >
              Enrol the first student
            </Link>
            .
          </EmptyState>
        )
      ) : (
        <>
          <StudentTable students={result.students} />
          <Pagination {...result} hrefFor={hrefFor} />
        </>
      )}
    </div>
  );
}
