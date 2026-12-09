"use client";

import Form from "next/form";
import Link from "next/link";
import { type ChangeEvent, useEffect, useRef } from "react";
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
 * A GET form: the filters end up in the URL, so a filtered list can be bookmarked
 * or shared, and it works without JavaScript (then the Search button applies them).
 * With JavaScript, the list updates as the filters change.
 */
export function StudentFilters({ filters, programmes, sessions }: Props) {
  const active = Boolean(filters.q || filters.programme || filters.status || filters.year);
  const formRef = useRef<HTMLFormElement>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The fields are uncontrolled, so copy the URL's values back in when it changes
  // (Clear, Back/Forward), but never into the field the user is typing in.
  useEffect(() => {
    for (const name of ["q", "programme", "status", "year"] as const) {
      const field = formRef.current?.elements.namedItem(name) as HTMLInputElement | null;
      if (field && field !== document.activeElement) field.value = filters[name] ?? "";
    }
  }, [filters]);

  useEffect(() => () => clearTimeout(typing.current), []);

  function handleChange(event: ChangeEvent<HTMLFormElement>) {
    clearTimeout(typing.current);
    const submit = () => formRef.current?.requestSubmit();
    // Wait for a pause in typing; dropdowns apply at once.
    if (event.target.name === "q") typing.current = setTimeout(submit, 300);
    else submit();
  }

  return (
    <Form
      action="/staff/students"
      replace
      ref={formRef}
      onChange={handleChange}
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
    </Form>
  );
}
