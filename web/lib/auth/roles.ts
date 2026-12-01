// Who may use what, from the design's table (docs/superpowers/specs/2026-11-30-crm-design.md).
// The server checks this on every page, route and server action (web/lib/auth/guard.ts).

import { ROLES, type Role } from "../crm/dashboard.ts";

export type Use = "dashboard" | "editor" | "library" | "janus" | "build" | "users" | "switch-role";

const EVERYONE: readonly Role[] = ["owner", "office", "drafter", "site", "production"];

const ALLOWED: Record<Use, readonly Role[]> = {
  dashboard: EVERYONE,
  editor: ["owner", "office", "drafter"],
  library: ["owner", "office", "drafter"],
  janus: ["owner", "office", "drafter"],
  build: ["owner", "drafter"],
  users: ["owner"],
  "switch-role": ["owner"],
};

export function isRole(value: unknown): value is Role {
  return ROLES.some((r) => r.id === value);
}

/** Whether someone with `role` may use `use`. Anything that is not one of the five roles may use nothing. */
export function can(role: unknown, use: Use): boolean {
  return isRole(role) && ALLOWED[use].includes(role);
}
