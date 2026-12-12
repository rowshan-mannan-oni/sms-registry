import type { Metadata } from "next";
import { Pagination } from "@/components/shared/pagination";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  AccountStatusDialog,
  NewAcademicDialog,
  ResetPasswordDialog,
  TutorModulesDialog,
} from "@/features/accounts/components/account-dialogs";
import { listStaffAccounts, type StaffAccount } from "@/features/accounts/queries";
import { listModules } from "@/features/assessments/queries";
import { requireStaff } from "@/features/auth/guards";
import { canManageStaffAccount, ROLE_LABEL } from "@/features/auth/rules";
import { formatDate } from "@/lib/format";
import { pageParam } from "@/lib/paging";

export const metadata: Metadata = { title: "Accounts" };

const EVENT_LABEL = {
  PASSWORD_RESET: "Password reset",
  PASSWORD_CHANGED: "Password changed",
  DEACTIVATED: "Deactivated",
  REACTIVATED: "Reactivated",
} as const;

function AccountStatus({ account }: { account: StaffAccount }) {
  if (account.deactivatedAt) return <StatusBadge tone="neutral">Deactivated</StatusBadge>;
  if (account.mustChangePassword)
    return <StatusBadge tone="warning">Must set password</StatusBadge>;
  return <StatusBadge tone="positive">Active</StatusBadge>;
}

type Event = NonNullable<StaffAccount["created"]>;

// A missing actor means the setup script did it (it has no account of its own).
const by = (event: Event) =>
  event.actor ? `by ${event.actor.name ?? "a staff member"}` : "by the setup script";

function History({ account }: { account: StaffAccount }) {
  const { created, latest } = account;
  return (
    <p className="text-muted-ink text-[14px]">
      {created
        ? `Created ${formatDate(created.at)} ${by(created)}.`
        : "Created before account history was kept."}
      {latest &&
        ` ${EVENT_LABEL[latest.action as keyof typeof EVENT_LABEL]} ${formatDate(latest.at)} ${by(latest)}.`}
    </p>
  );
}

export default async function AccountsPage({ searchParams }: PageProps<"/staff/accounts">) {
  const session = await requireStaff("REGISTRY");
  const page = pageParam.parse((await searchParams).page);
  const [{ accounts, ...paging }, modules] = await Promise.all([
    listStaffAccounts(page),
    listModules(session),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Staff accounts</h1>
          <p className="text-muted-ink mt-1">
            Student accounts are created at enrolment and reset from the student’s record.
          </p>
        </div>
        <NewAcademicDialog />
      </div>

      <ul className="divide-border border-border divide-y border-y">
        {accounts.map((account) => {
          const self = account.id === session.userId;
          const manageable = !self && canManageStaffAccount(session.role, account.role);
          return (
            <li
              key={account.id}
              className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-4"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{account.name}</span>
                  {self && <span className="text-muted-ink">(you)</span>}
                  <AccountStatus account={account} />
                </p>
                <p className="text-muted-ink break-all">
                  {ROLE_LABEL[account.role as keyof typeof ROLE_LABEL]} · {account.email}
                </p>
                <History account={account} />
                {account.role === "ACADEMIC" && (
                  <p
                    className={account.tutorOf.length ? "text-[14px]" : "text-red-ink text-[14px]"}
                  >
                    {account.tutorOf.length
                      ? `Teaches ${account.tutorOf.map((t) => t.module.code).join(", ")}.`
                      : "No modules yet, so they can’t see any assessments."}
                  </p>
                )}
              </div>
              {manageable ? (
                <div className="flex flex-wrap gap-2">
                  {account.role === "ACADEMIC" && (
                    <TutorModulesDialog
                      id={account.id}
                      name={account.name ?? account.email}
                      modules={modules}
                      assigned={account.tutorOf.map((t) => t.module.id)}
                    />
                  )}
                  {!account.deactivatedAt && (
                    <ResetPasswordDialog
                      url={`/api/staff-accounts/${account.id}/reset-password`}
                      email={account.email}
                      name={account.name ?? account.email}
                    />
                  )}
                  <AccountStatusDialog
                    id={account.id}
                    name={account.name ?? account.email}
                    active={!account.deactivatedAt}
                  />
                </div>
              ) : (
                <p className="text-muted-ink text-[14px]">
                  {self ? "Change your password from your menu." : "Managed by the setup script."}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <Pagination
        {...paging}
        hrefFor={(n) => (n > 1 ? `/staff/accounts?page=${n}` : "/staff/accounts")}
      />
    </div>
  );
}
