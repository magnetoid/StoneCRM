// Who may use what, from the design's table (docs/superpowers/specs/2026-11-30-crm-design.md).
// The server checks this on every page, route and server action (web/lib/auth/guard.ts).

import { ROLES, type Role } from "../crm/dashboard.ts";

export type Use =
  | "dashboard"
  | "editor"
  | "library"
  | "janus"
  | "build"
  | "users"
  | "switch-role"
  // Each person's own name and password.
  | "settings"
  // The business pages beside the dashboard: read from the database (lib/crm/load.ts).
  | "jobs"
  | "new-job"
  | "clients"
  | "installations"
  | "designs"
  | "payments"
  | "permits"
  | "cemeteries"
  | "containers"
  | "stock"
  | "suppliers"
  | "reports"
  // The client's Phase 1 line (docs/superpowers/specs/2026-12-04-phase1-line-design.md).
  | "leads"
  | "proposals"
  | "manufacturing";

const EVERYONE: readonly Role[] = ["owner", "office", "drafter", "site", "production"];

const ALLOWED: Record<Use, readonly Role[]> = {
  dashboard: EVERYONE,
  editor: ["owner", "office", "drafter"],
  library: ["owner", "office", "drafter"],
  janus: ["owner", "office", "drafter"],
  build: ["owner", "drafter"],
  users: ["owner"],
  "switch-role": ["owner"],
  settings: EVERYONE,
  jobs: EVERYONE,
  // Creating jobs, like changing a client or money: the owner and the office (the CRM design's table).
  "new-job": ["owner", "office"],
  clients: ["owner", "office"],
  installations: ["owner", "office", "site"],
  designs: ["owner", "office", "drafter"],
  // Money: the owner and the office only, as on the dashboards.
  payments: ["owner", "office"],
  permits: ["owner", "office", "production"],
  cemeteries: ["owner", "office", "drafter"],
  containers: ["owner", "office", "production"],
  stock: ["owner", "office", "production"],
  suppliers: ["owner", "office", "production"],
  reports: ["owner"],
  // Leads carry phone numbers and proposals carry amounts: the owner and the office, like Clients.
  leads: ["owner", "office"],
  proposals: ["owner", "office"],
  // The factories' side, with no prices: like Containers.
  manufacturing: ["owner", "office", "production"],
};

export function isRole(value: unknown): value is Role {
  return ROLES.some((r) => r.id === value);
}

/** Whether someone with `role` may use `use`. Anything that is not one of the five roles may use nothing. */
export function can(role: unknown, use: Use): boolean {
  return isRole(role) && ALLOWED[use].includes(role);
}
