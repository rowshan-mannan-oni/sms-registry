import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

/** What to spread onto the input, so the label, hint and error are linked to it. */
export type FieldControlProps = {
  id: string;
  name: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

type Props = {
  name: string;
  label: string;
  hint?: string;
  errors?: string[];
  children: (control: FieldControlProps) => ReactNode;
};

/** Label above, the control, then a hint or the error. Screen readers hear both. */
export function FormField({ name, label, hint, errors, children }: Props) {
  const id = `field-${name}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = errors?.length ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        name,
        "aria-invalid": errorId ? true : undefined,
        "aria-describedby": describedBy,
      })}
      {hint && (
        <p id={hintId} className="text-muted-ink text-[14px]">
          {hint}
        </p>
      )}
      {errorId && (
        <p id={errorId} className="text-red-ink text-[14px]">
          {errors!.join(" ")}
        </p>
      )}
    </div>
  );
}
