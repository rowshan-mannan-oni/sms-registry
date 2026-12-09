import type { Metadata } from "next";
import { SignedInPanel } from "@/features/auth/components/signed-in-panel";
import { requireStudent } from "@/features/auth/guards";

export const metadata: Metadata = { title: "My record" };

export default async function StudentHomePage() {
  const session = await requireStudent();
  return <SignedInPanel session={session} area="My record" />;
}
