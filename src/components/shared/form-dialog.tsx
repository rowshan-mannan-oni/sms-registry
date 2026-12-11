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
  /** Show this after success instead of closing, e.g. a one-time password. */
  result?: (data: never) => ReactNode;
  /** Go to this page after success instead, e.g. the record just created. */
  redirectTo?: (data: never) => string;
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
  result,
  redirectTo,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<{ data: unknown } | null>(null);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setError(null);
      setDone(null);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // React events bubble through the portal: don't also submit a form the trigger sits in.
    event.stopPropagation();
    setPending(true);
    const data = new FormData(event.currentTarget);
    // A name shared by several fields (checkboxes) is sent as an array of their values.
    const form = Object.fromEntries(
      [...new Set(data.keys())].map((name) => {
        const values = data.getAll(name);
        return [name, values.length > 1 ? values : values[0]];
      }),
    );
    const response = await apiRequest(method, url, form);
    setPending(false);
    if (!response.ok) return setError(response.error);
    if (redirectTo) return router.push(redirectTo(response.data as never));
    router.refresh();
    if (result) setDone({ data: response.data });
    else onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        {done && result ? (
          <div className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
            </DialogHeader>
            {result(done.data as never)}
            <DialogFooter className="-mx-5 -mb-5">
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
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
        )}
      </DialogContent>
    </Dialog>
  );
}
