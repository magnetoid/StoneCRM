"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Library, LogOut, MessageSquare, PencilRuler, UserCog } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import type { Role } from "../lib/crm/dashboard.ts";
import { isCurrent, menuFor } from "../lib/menu.ts";
import { signOut } from "./sign-out";

const ICONS = {
  "/dashboard": LayoutDashboard,
  "/": PencilRuler,
  "/library": Library,
  "/janus": MessageSquare,
  "/users": UserCog,
} as const;

/** The menu down the left side of every page: the pages this person's role may open, and who is signed in. */
export function AppMenu({ name, role, roleLabel }: { name: string; role: Role; roleLabel: string }) {
  const pathname = usePathname();
  // On a phone the menu slides over the page, so choosing a page closes it.
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-[61px] justify-center border-b border-sidebar-border px-4 group-data-[collapsible=icon]:px-2">
        <span className="truncate font-heading text-[1.0625rem] font-semibold group-data-[collapsible=icon]:hidden">
          Metropolis Monuments
        </span>
        <span
          className="hidden text-center font-heading text-[0.9375rem] font-semibold group-data-[collapsible=icon]:block"
          aria-hidden="true"
        >
          MM
        </span>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuFor(role).map((item) => {
                const Icon = ICONS[item.href];
                const current = isCurrent(item.href, pathname);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={
                        <Link
                          href={item.href}
                          aria-current={current ? "page" : undefined}
                          onClick={() => setOpenMobile(false)}
                        />
                      }
                      isActive={current}
                      tooltip={item.label}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <div className="grid px-2 pt-1 group-data-[collapsible=icon]:hidden">
          <span className="truncate text-[0.875rem] font-medium">{name}</span>
          <span className="truncate text-[0.8125rem] text-muted-foreground">{roleLabel}</span>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <form action={signOut}>
              <SidebarMenuButton type="submit" tooltip="Sign out">
                <LogOut />
                <span>Sign out</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
