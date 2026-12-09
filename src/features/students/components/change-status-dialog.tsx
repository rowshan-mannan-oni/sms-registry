"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { EnrolmentStatus } from "@/generated/prisma/enums";
import { apiRequest, type ApiError } from "@/lib/api-client";
import { ENROLMENT_STATUS } from "../display";
import { requiresReason } from "../rules";

type Props = {
  studentId: string;
  current: EnrolmentStatus;
  /** Worked out on the server from the transition rules. */
  options: readonly EnrolmentStatus[];
};

const REASON_EXAMPLES: Partial<Record<EnrolmentStatus, string>> = {
  DEFERRED: "For example: medical grounds, resuming next September",
  WITHDRAWN: "For example: left to take up employment",
};

export function ChangeStatusDialog({ studentId, current, options }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState<EnrolmentStatus | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);

  const reasonNeeded = to !== null && requiresReason(to);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setTo(null);
      setReason("");
      setError(null);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!to) return;
    setPending(true);
    const result = await apiRequest("POST", `/api/students/${studentId}/status`, {
      to,
      reason: reason || undefined,
      expectedFrom: current,
    });
    setPending(false);
    if (!result.ok) return setError(result.error);
    onOpenChange(false);
    router.refresh(); // re-render the page with the new status and history entry
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>Change status</Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>Change status</DialogTitle>
            <DialogDescription>
              Currently {ENROLMENT_STATUS[current].label.toLowerCase()}. The change is recorded in
              the status history.
            </DialogDescription>
          </DialogHeader>

          <fieldset className="flex flex-col gap-1">
            <legend className="mb-2 font-semibold">New status</legend>
            {options.map((value) => (
              <label key={value} className="flex h-9 items-center gap-2 max-sm:h-11">
                <input
                  type="radio"
                  name="to"
                  value={value}
                  checked={to === value}
                  onChange={() => setTo(value)}
                  className="accent-ledger size-4"
                />
                {ENROLMENT_STATUS[value].label}
              </label>
            ))}
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="status-reason">{reasonNeeded ? "Reason" : "Reason (optional)"}</Label>
            <Textarea
              id="status-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              required={reasonNeeded}
              placeholder={to ? REASON_EXAMPLES[to] : ""}
            />
          </div>

          {error && (
            <div role="alert" className="text-red-ink flex flex-col items-start gap-2">
              <p>{error.message}</p>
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
            <Button type="submit" disabled={!to || (reasonNeeded && !reason.trim()) || pending}>
              {pending ? "Saving…" : "Change status"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
