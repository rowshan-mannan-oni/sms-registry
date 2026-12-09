"use client"; // Error boundaries must be Client Components

import { Button } from "@/components/ui/button";

// Shown when a page crashes. The details were already logged on the server;
// the user only sees what to do next.
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-bold">This page couldn’t load</h1>
      <p className="text-muted-ink">Nothing was changed. Try again, or come back in a minute.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
