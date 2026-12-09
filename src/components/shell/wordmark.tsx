import Link from "next/link";

export function Wordmark({ href }: { href: string }) {
  return (
    <Link href={href} className="font-heading shrink-0 text-lg font-bold whitespace-nowrap">
      SMS Registry
    </Link>
  );
}
