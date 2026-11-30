// The app's left menu. List a page here only once it exists (tests/menu.test.ts checks).

export const MENU_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/", label: "Editor" },
  { href: "/library", label: "Library" },
  { href: "/janus", label: "Janus" },
] as const;

/** Whether the menu item for `href` is the page at `pathname`. */
export function isCurrent(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
