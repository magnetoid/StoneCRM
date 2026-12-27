"use client";

// The signed-in person's menu, at the top right of every page: who they are, Settings, Sign out.
// It sits above the page's header (the layout draws it once); headers leave room for it on the right.

import Link from "next/link";
import { LogOut, Settings } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials } from "../lib/initials.ts";
import { signOut } from "./sign-out";

export function UserMenu({ name, email, roleLabel }: { name: string; email: string; roleLabel: string }) {
  return (
    <div className="fixed right-4 top-[11px] z-30 @max-[760px]:right-3">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`${name}: account menu`}
          className="grid size-9.5 place-items-center rounded-full border border-border bg-card text-[0.8125rem] font-semibold text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          {initials(name)}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="grid gap-0.5">
              <span className="truncate text-[0.875rem] font-medium text-foreground">{name}</span>
              <span className="truncate text-[0.8125rem] font-normal text-muted-foreground">{email}</span>
              <span className="truncate text-[0.8125rem] font-normal text-muted-foreground">{roleLabel}</span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<Link href="/settings" />}>
            <Settings />
            Settings
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void signOut()}>
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
