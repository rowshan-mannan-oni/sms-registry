"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { applyTheme } from "@/components/shared/theme-switch";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { parseTheme, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type ShellUser = { name: string; email: string; roleLabel: string };

type Props = {
  user: ShellUser;
  theme: Theme;
  /** Sidebar menus open upwards from the bottom-left; header menus drop down on the right. */
  placement: "sidebar" | "header";
};

export function UserMenu({ user, theme: initial, placement }: Props) {
  const [theme, setTheme] = useState(initial);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn(
            "h-auto min-w-0 shrink gap-2 py-1.5",
            placement === "sidebar" && "w-full justify-between",
          )}
        >
          <span className="min-w-0 text-left">
            <span className="block truncate">{user.name}</span>
            {placement === "sidebar" && (
              <span className="text-muted-ink block text-[13px] font-normal">{user.roleLabel}</span>
            )}
          </span>
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={placement === "sidebar" ? "top" : "bottom"}
        align={placement === "sidebar" ? "start" : "end"}
        className="w-64"
      >
        <DropdownMenuLabel className="font-normal">
          <span className="block font-semibold">{user.name}</span>
          <span className="text-muted-ink block truncate">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account/password">Change password</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-muted-ink text-[13px]">Theme</DropdownMenuLabel>
        {/* Radio items (not plain buttons) so the theme can be changed with the keyboard. */}
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(value) => {
            const next = parseTheme(value);
            setTheme(next);
            applyTheme(next);
          }}
        >
          <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
