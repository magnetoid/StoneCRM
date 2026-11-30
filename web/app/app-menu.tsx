"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Library, MessageSquare, PencilRuler } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { MENU_ITEMS, isCurrent } from "../lib/menu.ts";

const ICONS = { "/dashboard": LayoutDashboard, "/": PencilRuler, "/library": Library, "/janus": MessageSquare } as const;

/** The menu down the left side of every page. */
export function AppMenu() {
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
              {MENU_ITEMS.map((item) => {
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
      <SidebarRail />
    </Sidebar>
  );
}
