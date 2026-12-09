import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { accountStatus, CHARGE_TYPE_LABEL, PAYMENT_METHOD_LABEL } from "../display";
import type { StudentAccount } from "../queries";
import { VoidPaymentDialog } from "./void-payment-dialog";

type Props = {
  account: StudentAccount;
  /** Staff see who did what, voided payments and the Void action. */
  staff?: boolean;
};

/** Balance first, then what was charged (oldest due first), then what was paid (newest first). */
export function FeeAccount({ account, staff = false }: Props) {
  const { summary, charges, payments } = account;
  const status = accountStatus(summary);

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-[repeat(4,max-content)]">
        <Figure label="Charged" value={formatMoney(summary.chargedPence)} />
        <Figure label="Paid" value={formatMoney(summary.paidPence)} />
        <Figure
          label={summary.creditPence > 0 ? "In credit" : "Outstanding"}
          value={formatMoney(summary.creditPence || summary.outstandingPence)}
          strong
        />
        <div className="flex flex-col gap-1">
          <dt className="text-muted-ink text-[14px]">Status</dt>
          <dd>
            <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
          </dd>
        </div>
      </dl>

      {summary.isOverdue && (
        <p role="status" className="text-red-ink">
          <strong className="tabular-nums">{formatMoney(summary.overduePence)}</strong> is overdue,
          the oldest since {formatDate(summary.oldestOverdueDueDate!)} ({days(summary.daysOverdue)}
          ).
        </p>
      )}

      <section aria-labelledby="charges-heading" className="flex flex-col gap-2">
        <h3 id="charges-heading" className="font-semibold">
          Charges and credits
        </h3>
        {charges.length === 0 ? (
          <EmptyState title="No charges yet" />
        ) : (
          <ul className="divide-border border-border divide-y border-y">
            {charges.map((c) => (
              <Row
                key={c.id}
                amount={
                  c.amountPence < 0
                    ? `${formatMoney(-c.amountPence)} credit`
                    : formatMoney(c.amountPence)
                }
                title={c.description}
                detail={[
                  `${CHARGE_TYPE_LABEL[c.type]}, ${c.academicYear}`,
                  c.amountPence > 0
                    ? `due ${formatDate(c.dueDate)}`
                    : `from ${formatDate(c.dueDate)}`,
                  staff && c.createdBy?.name && `added by ${c.createdBy.name}`,
                ]}
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="payments-heading" className="flex flex-col gap-2">
        <h3 id="payments-heading" className="font-semibold">
          Payments
        </h3>
        {payments.length === 0 ? (
          <EmptyState title="No payments recorded" />
        ) : (
          <ul className="divide-border border-border divide-y border-y">
            {payments.map((p) => {
              const voided = p.voidedAt !== null;
              const summaryText = `${formatMoney(p.amountPence)}, ${p.reference}`;
              return (
                <Row
                  key={p.id}
                  muted={voided}
                  amount={formatMoney(p.amountPence)}
                  title={
                    <>
                      <span className="tabular-nums">{p.reference}</span>
                      {voided && (
                        <StatusBadge tone="neutral" className="ml-2">
                          Voided
                        </StatusBadge>
                      )}
                    </>
                  }
                  detail={[
                    `${PAYMENT_METHOD_LABEL[p.method]}, received ${formatDate(p.paidOn)}`,
                    staff && p.recordedBy?.name && `recorded by ${p.recordedBy.name}`,
                  ]}
                  note={
                    <>
                      {p.note && <p className="break-words">{p.note}</p>}
                      {voided && (
                        <p className="break-words">
                          Voided {formatDate(p.voidedAt!)}
                          {p.voidedBy?.name && ` by ${p.voidedBy.name}`}: {p.voidReason}
                        </p>
                      )}
                    </>
                  }
                  action={
                    staff && !voided && <VoidPaymentDialog paymentId={p.id} summary={summaryText} />
                  }
                />
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-ink text-[14px]">{label}</dt>
      <dd className={cn("text-lg tabular-nums", strong && "font-semibold")}>{value}</dd>
    </div>
  );
}

type RowProps = {
  title: React.ReactNode;
  amount: string;
  /** Parts joined with " · "; false and empty values are skipped. */
  detail: (string | false | null | undefined)[];
  note?: React.ReactNode;
  action?: React.ReactNode;
  muted?: boolean;
};

function Row({ title, amount, detail, note, action, muted }: RowProps) {
  return (
    <li className={cn("flex items-start gap-4 py-3", muted && "text-muted-ink")}>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-muted-ink text-[14px]">{detail.filter(Boolean).join(" · ")}</p>
        {note}
      </div>
      <p className={cn("shrink-0 text-right tabular-nums", muted && "line-through")}>{amount}</p>
      {action}
    </li>
  );
}
