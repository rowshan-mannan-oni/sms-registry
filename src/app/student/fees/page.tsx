import type { Metadata } from "next";
import { requireStudent } from "@/features/auth/guards";
import { FeeAccount } from "@/features/fees/components/fee-account";
import { getStudentAccount } from "@/features/fees/queries";

export const metadata: Metadata = { title: "My fees" };

export default async function StudentFeesPage() {
  // The id comes from the session, never from the URL (IDOR protection).
  const { studentId } = await requireStudent();
  const account = await getStudentAccount(studentId, { includeVoided: false });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">My fees</h1>
      <FeeAccount account={account} />
      <p className="text-muted-ink text-[14px]">
        Questions about your account? Contact the Registry.
      </p>
    </div>
  );
}
