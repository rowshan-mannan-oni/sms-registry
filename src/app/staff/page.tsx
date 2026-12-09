import type { Metadata } from "next";
import { SignedInPanel } from "@/features/auth/components/signed-in-panel";
import { requireStaff } from "@/features/auth/guards";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffHomePage() {
  const session = await requireStaff();
  return <SignedInPanel session={session} area="Registry staff" />;
}
