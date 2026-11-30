// The app's left menu. List a page here only once it exists (tests/menu.test.ts checks). Each item
// names the use that decides who sees it (web/lib/auth/roles.ts); the page itself checks again.

import type { Role } from "./crm/dashboard.ts";
import { can, type Use } from "./auth/roles.ts";

export type MenuItem = { href: "/dashboard" | "/" | "/library" | "/janus" | "/users"; label: string; use: Use };

export const MENU_ITEMS: readonly MenuItem[] = [
  { href: "/dashboard", label: "Dashboard", use: "dashboard" },
  { href: "/", label: "Editor", use: "editor" },
  { href: "/library", label: "Library", use: "library" },
  { href: "/janus", label: "Janus", use: "janus" },
  { href: "/users", label: "Users", use: "users" },
];

/** The menu items someone with `role` may open. */
export function menuFor(role: Role): MenuItem[] {
  return MENU_ITEMS.filter((item) => can(role, item.use));
}

/** Whether the menu item for `href` is the page at `pathname`. */
export function isCurrent(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
