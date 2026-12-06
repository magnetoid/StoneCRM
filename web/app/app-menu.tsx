"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  ChevronRight,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Contact,
  Container,
  Factory,
  FileCheck,
  Hammer,
  Inbox,
  LayoutDashboard,
  Library,
  LogOut,
  MapPin,
  MessageSquare,
  PencilRuler,
  PenTool,
  ScrollText,
  UserCog,
  Wallet,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import type { Role } from "../lib/crm/dashboard.ts";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { DEFAULT_FOLDED, groupOpen, isCurrent, menuGroupsFor, readFolded, type MenuHref } from "../lib/menu.ts";
import { JumpToBox, JumpToRow } from "./jump-to";
import { signOut } from "./sign-out";

const ICONS: Record<MenuHref, typeof LayoutDashboard> = {
  "/dashboard": LayoutDashboard,
  "/leads": Inbox,
  "/proposals": ScrollText,
  "/jobs": ClipboardList,
  "/clients": Contact,
  "/installations": CalendarDays,
  "/designs": PenTool,
  "/": PencilRuler,
  "/library": Library,
  "/payments": Wallet,
  "/permits": FileCheck,
  "/cemeteries": MapPin,
  "/manufacturing": Hammer,
  "/containers": Container,
  "/stock": Boxes,
  "/suppliers": Factory,
  "/reports": ChartColumn,
  "/janus": MessageSquare,
  "/users": UserCog,
};

const FOLDED_KEY = "menu-folded";

/** The menu down the left side of every page: the pages this person's role may open, and who is signed in. */
export function AppMenu({ name, role, roleLabel }: { name: string; role: Role; roleLabel: string }) {
  const pathname = usePathname();
  // On a phone the menu slides over the page, so choosing a page closes it.
  const { setOpenMobile, state, isMobile } = useSidebar();
  // Which groups are folded. The browser remembers; until it has been read, the defaults stand.
  const [folded, setFolded] = useState<readonly string[]>(DEFAULT_FOLDED);
  // A browser with storage turned off keeps the defaults, and forgets a fold when the page reloads.
  useEffect(() => {
    try {
      setFolded(readFolded(window.localStorage.getItem(FOLDED_KEY)));
    } catch {
      // Keep the defaults.
    }
  }, []);
  const toggle = (group: string) => {
    const next = folded.includes(group) ? folded.filter((g) => g !== group) : [...folded, group];
    setFolded(next);
    try {
      window.localStorage.setItem(FOLDED_KEY, JSON.stringify(next));
    } catch {
      // Not remembered.
    }
  };
  const icons = state === "collapsed" && !isMobile;
  const [searching, setSearching] = useState(false);
  return (
    <>
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-[61px] justify-center border-b border-sidebar-border px-4 group-data-[collapsible=icon]:px-2">
        <span className="truncate font-heading text-[1.0625rem] font-semibold group-data-[collapsible=icon]:hidden">
          StoneRM
        </span>
        <span
          className="hidden text-center font-heading text-[0.9375rem] font-semibold group-data-[collapsible=icon]:block"
          aria-hidden="true"
        >
          SC
        </span>
      </SidebarHeader>
      {/* Collapsed to icons, shadcn hides what doesn't fit; scroll instead, so short windows reach every page. */}
      <SidebarContent className="group-data-[collapsible=icon]:overflow-auto">
        <SidebarGroup className="pb-0">
          <JumpToRow onOpen={() => setSearching(true)} />
        </SidebarGroup>
        {menuGroupsFor(role).map(({ group, items }) => {
          const holdsCurrent = items.some((item) => isCurrent(item.href, pathname));
          const open = groupOpen(group, { holdsCurrent, icons, folded });
          return (
          <SidebarGroup key={group} className="py-1">
            <SidebarGroupLabel
              // The group holding the current page stays open, and folded to icons there are no labels: no button then.
              render={holdsCurrent || icons ? undefined : <button type="button" aria-expanded={open} aria-controls={`menu-${group}`} onClick={() => toggle(group)} />}
              className={cn("w-full justify-between group-data-[collapsible=icon]:pointer-events-none", !holdsCurrent && !icons && "cursor-pointer hover:text-sidebar-foreground")}
            >
              {group}
              {!holdsCurrent && !icons && <ChevronRight aria-hidden className={cn("transition-transform duration-200", open && "rotate-90")} />}
            </SidebarGroupLabel>
            <SidebarGroupContent id={`menu-${group}`} hidden={!open}>
              <SidebarMenu>
                {items.map((item) => {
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
                        // shadcn moves only the size; the highlight also fades as the page changes.
                        className="transition-[width,height,padding,background-color,color] duration-200"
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
          );
        })}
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
    {/* Outside the menu, which a phone takes off the page while it is closed: Cmd+K works there too. */}
    <JumpToBox open={searching} onOpenChange={setSearching} onGo={() => setOpenMobile(false)} />
    </>
  );
}
