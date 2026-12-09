import Link from "next/link";
import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import { ENROLMENT_STATUS } from "../display";
import type { StudentListItem } from "../queries";

/** Withdrawn and completed students stay in the list, but quieter. */
const inactive = (s: StudentListItem) => s.status === "WITHDRAWN" || s.status === "COMPLETED";

export function StudentTable({ students }: { students: StudentListItem[] }) {
  return (
    <>
      {/* Tablet and desktop: a dense table; the whole row opens the record. */}
      <table className="w-full border-collapse text-[14px] max-sm:hidden">
        <thead className="bg-shelf text-left">
          <tr className="border-border border-y">
            <th scope="col" className="px-3 py-2 font-semibold">
              Student number
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Name
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Programme
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Session
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => {
            const status = ENROLMENT_STATUS[s.status];
            return (
              <tr
                key={s.id}
                className={cn(
                  "border-border hover:bg-hover relative h-10 border-b",
                  inactive(s) && "text-muted-ink",
                )}
              >
                <td className="px-3 tabular-nums">{s.studentNumber}</td>
                <td className="px-3">
                  {/* The link's ::after covers the row, so the row is one big target. */}
                  <Link
                    href={`/staff/students/${s.id}`}
                    className="focus-visible:after:outline-ring font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2"
                  >
                    {s.fullName}
                  </Link>
                </td>
                <td className="px-3" title={s.programme.name}>
                  {s.programme.code}
                </td>
                <td className="px-3 tabular-nums">{s.academicYear}</td>
                <td className="px-3">
                  <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Phones: stacked two-line rows, each one tap target. */}
      <ul className="divide-border border-border divide-y border-y sm:hidden">
        {students.map((s) => {
          const status = ENROLMENT_STATUS[s.status];
          return (
            <li key={s.id}>
              <Link
                href={`/staff/students/${s.id}`}
                className={cn(
                  "flex items-center justify-between gap-3 py-3",
                  inactive(s) && "text-muted-ink",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{s.fullName}</span>
                  <span className="text-muted-ink block text-[14px] tabular-nums">
                    {s.studentNumber}, {s.programme.code}
                  </span>
                </span>
                <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
