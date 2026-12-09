import { redirect } from "next/navigation";
import { requireUser } from "@/features/auth/guards";
import { homeFor } from "@/features/auth/rules";

// No page of its own: everyone is sent to their area (or to /login by requireUser).
export default async function HomePage() {
  const session = await requireUser();
  redirect(homeFor(session.role));
}
