"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { apiRequest, type ApiError } from "@/lib/api-client";

type Props = {
  /** The button that opens the dialog. */
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  submitLabel: string;
  method: "POST" | "PATCH";
  url: string;
  /** The fields. `errorsFor` gives the server's errors for one field. */
  children: (errorsFor: (field: string) => string[] | undefined) => ReactNode;
};

/**
 * A dialog with a form that sends its fields as JSON to our API, shows errors in
 * place, and refreshes the page on success. The fields reset each time it opens.
 */
export function FormDialog({
  trigger,
  title,
  description,
  submitLabel,
  method,
  url,
  children,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setError(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const result = await apiRequest(method, url, form);
    setPending(false);
    if (!result.ok) return setError(result.error);
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          {children((field) => error?.fields?.[field])}
          {error && !error.fields && (
            <div role="alert" className="text-red-ink flex flex-col items-start gap-2">
              <p>{error.message}</p>
              {/* Someone else changed the record: offer the fresh version. */}
              {error.code === "CONFLICT" && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => (onOpenChange(false), router.refresh())}
                >
                  Reload the record
                </Button>
              )}
            </div>
          )}
          <DialogFooter className="-mx-5 -mb-5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
