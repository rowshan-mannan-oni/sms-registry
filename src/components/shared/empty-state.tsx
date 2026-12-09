import type { ReactNode } from "react";

/** Says what's missing and what to do next. The one place content is centred. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-border flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="text-muted-ink">{children}</div>}
    </div>
  );
}
