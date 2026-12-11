import type { Metadata } from "next";
import { requireStaff } from "@/features/auth/guards";
import { EnrolForm } from "@/features/students/components/enrol-form";
import { listProgrammes } from "@/features/students/queries";
import { enrollableSessions } from "@/features/students/rules";
import { todayInLondon } from "@/lib/dates";

export const metadata: Metadata = { title: "Enrol student" };

export default async function EnrolStudentPage() {
  await requireStaff("REGISTRY");
  const programmes = await listProgrammes();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Enrol student</h1>
      <EnrolForm programmes={programmes} sessions={enrollableSessions(todayInLondon())} />
    </div>
  );
}
