"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "../actions";
import type { DemoAccount } from "../demo";

type Props = {
  /** Empty unless DEMO_LOGINS=true. */
  demoAccounts: readonly DemoAccount[];
  demoPassword?: string;
  /** Where to go after signing in, from ?next= (checked again on the server). */
  next?: string;
};

export function LoginForm({ demoAccounts, demoPassword, next }: Props) {
  const [state, action, pending] = useActionState(signIn, undefined);

  return (
    <>
      <form action={action} className="flex flex-col gap-4">
        {next && <input type="hidden" name="next" value={next} />}
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            defaultValue={state?.email}
            aria-invalid={state ? true : undefined}
            aria-describedby="sign-in-error"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={state ? true : undefined}
            aria-describedby="sign-in-error"
          />
        </div>

        <p id="sign-in-error" role="alert" className="text-red-ink min-h-5 text-[15px]">
          {state?.error}
        </p>

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      {demoAccounts.length > 0 && (
        <section aria-labelledby="demo-heading" className="border-border mt-10 border-t pt-6">
          <h2 id="demo-heading" className="text-base font-semibold">
            Demo accounts
          </h2>
          <p className="text-muted-ink mt-1 text-[15px]">
            Every account uses the password <span className="font-semibold">{demoPassword}</span>.
          </p>
          <ul className="divide-border mt-4 divide-y">
            {demoAccounts.map((account) => (
              <li key={account.email} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{account.name}</p>
                  <p className="text-muted-ink truncate text-[15px]">{account.note}</p>
                </div>
                {/* Each button is its own tiny form sending this account's details. */}
                <form action={action}>
                  <input type="hidden" name="email" value={account.email} />
                  <input type="hidden" name="password" value={demoPassword} />
                  {next && <input type="hidden" name="next" value={next} />}
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={pending}
                    aria-label={`Sign in as ${account.name}`}
                  >
                    Sign in
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
