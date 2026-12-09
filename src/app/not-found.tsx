import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-muted-ink">
        The address may be mistyped, or the record may not exist.
      </p>
      <Link href="/" className="text-ledger font-semibold underline underline-offset-4">
        Go to your home page
      </Link>
    </main>
  );
}
