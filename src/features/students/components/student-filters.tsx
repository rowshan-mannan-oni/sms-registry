import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { ENROLMENT_STATUS } from "../display";
import type { StudentFilters as Filters } from "../schemas";

type Props = {
  filters: Filters;
  programmes: { id: string; name: string }[];
  sessions: string[];
};

/**
 * A plain GET form: the filters end up in the URL, so a filtered list can be
 * bookmarked or shared, and it works without JavaScript.
 */
export function StudentFilters({ filters, programmes, sessions }: Props) {
  const active = Boolean(filters.q || filters.programme || filters.status || filters.year);

  return (
    <form
      method="get"
      role="search"
      className="grid gap-3 sm:grid-cols-[minmax(14rem,2fr)_repeat(3,minmax(9rem,1fr))_auto] sm:items-end"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="q">Search</Label>
        <Input
          id="q"
          name="q"
          type="search"
          placeholder="Name, student number or email"
          defaultValue={filters.q}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="programme">Programme</Label>
        <NativeSelect id="programme" name="programme" defaultValue={filters.programme ?? ""}>
          <option value="">All programmes</option>
          {programmes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="status">Status</Label>
        <NativeSelect id="status" name="status" defaultValue={filters.status ?? ""}>
          <option value="">All statuses</option>
          {Object.entries(ENROLMENT_STATUS).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="year">Session</Label>
        <NativeSelect id="year" name="year" defaultValue={filters.year ?? ""}>
          <option value="">All sessions</option>
          {sessions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" className="max-sm:flex-1">
          Search
        </Button>
        {active && (
          <Link
            href="/staff/students"
            className="text-ledger font-semibold underline-offset-4 hover:underline"
          >
            Clear
          </Link>
        )}
      </div>
    </form>
  );
}
