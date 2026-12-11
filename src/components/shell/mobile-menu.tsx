"use client";

import Link from "next/link";
import { useState } from "react";
import { ThemeSwitch } from "@/components/shared/theme-switch";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Theme } from "@/lib/theme";
import { NavLinks, type NavItem } from "./nav-links";
import { SignOutButton } from "./sign-out-button";
import type { ShellUser } from "./user-menu";

/** Staff on a phone: a "Menu" button opening a full-height navigation sheet. */
export function MobileMenu({
  items,
  user,
  theme,
}: {
  items: readonly NavItem[];
  user: ShellUser;
  theme: Theme;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline">Menu</Button>
      </SheetTrigger>
      <SheetContent side="left" className="bg-shelf w-full max-w-xs gap-0">
        <SheetHeader>
          <SheetTitle className="font-heading text-lg font-bold">SMS Registry</SheetTitle>
        </SheetHeader>
        <nav aria-label="Main" className="px-2">
          <NavLinks items={items} layout="sidebar" onNavigate={() => setOpen(false)} />
        </nav>
        <div className="border-border mt-auto flex flex-col gap-4 border-t p-4">
          <div>
            <p className="font-semibold">{user.name}</p>
            <p className="text-muted-ink truncate">{user.email}</p>
            <Link
              href="/account/password"
              className="text-ledger mt-1 inline-block font-semibold underline-offset-4 hover:underline"
            >
              Change password
            </Link>
          </div>
          <ThemeSwitch initial={theme} />
          <SignOutButton />
        </div>
      </SheetContent>
    </Sheet>
  );
}
