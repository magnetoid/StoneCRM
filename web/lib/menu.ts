// The app's left menu. List a page here only once it exists (tests/menu.test.ts checks). Each item
// names the use that decides who sees it (web/lib/auth/roles.ts); the page itself checks again.

import type { Role } from "./crm/dashboard.ts";
import { can, type Use } from "./auth/roles.ts";

export type MenuGroup = "Work" | "Design" | "Office" | "Production" | "Team";

export type MenuHref =
  | "/dashboard"
  | "/leads"
  | "/proposals"
  | "/jobs"
  | "/clients"
  | "/installations"
  | "/designs"
  | "/"
  | "/library"
  | "/payments"
  | "/permits"
  | "/cemeteries"
  | "/manufacturing"
  | "/containers"
  | "/stock"
  | "/suppliers"
  | "/reports"
  | "/janus"
  | "/users";

export type MenuItem = { group: MenuGroup; href: MenuHref; label: string; use: Use };

export const MENU_ITEMS: readonly MenuItem[] = [
  { group: "Work", href: "/dashboard", label: "Dashboard", use: "dashboard" },
  { group: "Work", href: "/leads", label: "Leads", use: "leads" },
  { group: "Work", href: "/proposals", label: "Proposals", use: "proposals" },
  { group: "Work", href: "/jobs", label: "Jobs", use: "jobs" },
  { group: "Work", href: "/clients", label: "Clients", use: "clients" },
  { group: "Work", href: "/installations", label: "Installations", use: "installations" },
  { group: "Design", href: "/designs", label: "Designs", use: "designs" },
  { group: "Design", href: "/", label: "Editor", use: "editor" },
  { group: "Design", href: "/library", label: "Library", use: "library" },
  { group: "Office", href: "/payments", label: "Payments", use: "payments" },
  { group: "Office", href: "/permits", label: "Permits", use: "permits" },
  { group: "Office", href: "/cemeteries", label: "Cemeteries", use: "cemeteries" },
  { group: "Production", href: "/manufacturing", label: "Manufacturing", use: "manufacturing" },
  { group: "Production", href: "/containers", label: "Containers", use: "containers" },
  { group: "Production", href: "/stock", label: "Stock", use: "stock" },
  { group: "Production", href: "/suppliers", label: "Suppliers", use: "suppliers" },
  { group: "Team", href: "/reports", label: "Reports", use: "reports" },
  { group: "Team", href: "/janus", label: "Janus", use: "janus" },
  { group: "Team", href: "/users", label: "Users", use: "users" },
];

/** The menu items someone with `role` may open. */
export function menuFor(role: Role): MenuItem[] {
  return MENU_ITEMS.filter((item) => can(role, item.use));
}

/** The menu items someone with `role` may open, in their groups, leaving out groups with nothing to show. */
export function menuGroupsFor(role: Role): { group: MenuGroup; items: MenuItem[] }[] {
  const groups: { group: MenuGroup; items: MenuItem[] }[] = [];
  for (const item of menuFor(role)) {
    const last = groups.at(-1);
    if (last?.group === item.group) last.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  return groups;
}

/** Whether the menu item for `href` is the page at `pathname`. */
export function isCurrent(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
