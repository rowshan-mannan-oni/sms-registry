import type { ReactNode } from "react";

type Field = { label: string; value: ReactNode };

type Props = {
  /** Shown on the folder tab, e.g. SMS-2026-0001. */
  number: string;
  name: string;
  fields: Field[];
  /** Buttons such as "Change status". On phones they drop below the fields, full width. */
  actions?: ReactNode;
};

/** The student file: a manila folder whose tab carries the student number. The app's one bold element. */
export function RecordHeader({ number, name, fields, actions }: Props) {
  return (
    <header>
      <span className="border-manila-edge bg-manila font-heading relative top-px inline-block rounded-t-xl border border-b-0 px-4 pt-2 pb-1.5 font-semibold tabular-nums">
        {number}
      </span>
      <div className="border-manila-edge bg-manila flex flex-col gap-3 rounded-xl rounded-tl-none border p-5 sm:grid sm:grid-cols-[1fr_auto] sm:items-start">
        <h1 className="text-2xl font-bold break-words sm:text-[30px]">{name}</h1>
        {actions && (
          <div className="order-last flex flex-wrap gap-2 max-sm:*:flex-1 sm:order-none sm:justify-end">
            {actions}
          </div>
        )}
        <dl className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:flex-wrap sm:gap-x-8">
          {fields.map((field) => (
            <div key={field.label}>
              <dt className="text-tab-label text-[13px] font-semibold">{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  );
}
