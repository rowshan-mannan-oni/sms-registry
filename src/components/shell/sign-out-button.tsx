import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";

/** A plain form posting to the sign-out action, so it works even before JavaScript loads. */
export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action={signOut} className={className}>
      <Button type="submit" variant="outline" className="w-full">
        Sign out
      </Button>
    </form>
  );
}
