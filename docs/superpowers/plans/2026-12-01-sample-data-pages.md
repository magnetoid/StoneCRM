# Sample Data on Every Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill the 11 placeholder pages with read-only tables of invented data from one shared sample.

**Architecture:** `sampleData(today)` grows to about 95 invented jobs plus small sample lists
(enquiries, stock, suppliers). Pure functions in `web/lib/crm/pages.ts` turn it into each page's
rows. Each page checks the session, passes `dataFor(role, …)` to a server-component view of shadcn
Cards and Tables.

**Tech Stack:** Next.js 16 (server components), TypeScript, shadcn/ui (base-maia), vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-sample-data-pages-design.md`

## Global Constraints

- Every name is invented; never Bouzounis, Tzifas or Sourlango. Emails end in `@example.com`.
- Drafter, site and production never get prices or payments: pages pass jobs through `dataFor(role, data)`; money columns only when `seesMoney(role)`.
- No prices on Stock or Suppliers. No phone numbers for cemeteries.
- Every page calls `requirePage("<slug>")` before anything else. No file outside routes may end in `page.tsx`.
- Sizes in millimetres. Same data on every load (fixed seed, no `Math.random`). Dates from `todayInSydney()`.
- shadcn components only, no hand-styled controls; layouts use container queries.
- The Editor, the roles table and the menu don't change.

## Review Focus

1. A role without money (drafter on Jobs, Designs, Cemeteries; site on Jobs, Installations; production on Jobs, Permits, Containers, Stock, Suppliers) sees no price, paid or balance anywhere on the page, and the page passes none.
2. 95-row tables beside the menu at 760 px: tables scroll sideways inside their card, the page itself doesn't.
3. "This month" and "last 12 months" use Sydney's today, not the server's UTC date.
4. A job with no container, installation date or order code shows "—", never "undefined" or an empty cell.
5. Reloading shows the same jobs and the same totals.

---

### Task 1: The shared sample grows

**Files:**
- Modify: `web/lib/crm/sample.ts`, `web/app/dashboard/page.tsx`
- Create: `web/lib/crm/today.ts`, `tests/sample-data.test.ts`

**Interfaces:**
- Produces: `sampleData(today: string): CrmData` (≥ 90 jobs, containers 18–31);
  `type Enquiry = { id: string; family: string; contact: string; phone: string; since: string; note: string }`, `sampleEnquiries(today: string): Enquiry[]`;
  `type StockItem = { id: string; kind: string; material: string; sizeMm?: [number, number, number]; onHand: number; onOrder: number; setAsideFor: string[] }` (job ids), `sampleStock(): StockItem[]`;
  `type Supplier = { id: string; name: string; supplies: string; place: string; contact: string; phone: string; email: string; leadWeeks: number; onOrder: number }`, `sampleSuppliers(): Supplier[]`;
  `todayInSydney(): string` in `web/lib/crm/today.ts`.

- [ ] **Step 1: Write `tests/sample-data.test.ts`**: at least 90 jobs with unique ids; every stage present; at least 40 completed jobs installed across at least 18 different months; containers 18 to 31 present and every job's container among them; no family is Bouzounis, Tzifas or Sourlango (any case); two calls with the same `today` give equal data; at least 8 enquiries, 25 stock items (no key matching /price|cost/i), 8 suppliers (emails end `@example.com`).
- [ ] **Step 2: Run** `npx vitest run tests/sample-data.test.ts`. Expected: FAIL (32 jobs, no `sampleEnquiries`).
- [ ] **Step 3: Implement.** Keep the 32 written jobs; add generated ones from invented family and given-name lists with a small seeded generator (mulberry32 or an LCG); `installed()` takes the container so finished jobs spread over containers 18–26 by date. Move `todayInSydney` to `today.ts`; the dashboard page imports it.
- [ ] **Step 4: Run** `npx vitest run tests/sample-data.test.ts tests/crm-dashboard.test.ts tests/dashboard-page.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** "Sample: about 95 invented jobs, enquiries, stock and suppliers".

### Task 2: Each page's rows

**Files:**
- Create: `web/lib/crm/pages.ts`, `tests/crm-pages.test.ts`

**Interfaces:**
- Consumes: Task 1's types; `Job`, `CrmData`, `Row`, `Stage`, `STAGES`, `balance`, `paid`, `daysBetween` from `dashboard.ts`.
- Produces:
  - `jobStep(job: Job, data: CrmData, today: string): string`
  - `jobsPage(data, today): { rows: { job: Job; step: string }[]; counts: { stage: Stage; label: string; count: number }[] }` (newest contract first)
  - `clientsPage(data): { family; contact; phone; email; jobs: Job[]; balanceCents: number }[]` (by family)
  - `installationsPage(data, today): { booked: Row[]; ready: Row[]; waitingOnPermit: Row[]; recent: Row[] }`
  - `designsPage(data, enquiries, today): { step: number; title: string; rows: { family: string; note: string; days: number }[] }[]` (six, in `DESIGN_STEPS` order)
  - `paymentsPage(data, today): { owedCents; paidThisMonthCents; overdue: number; received: { job: Job; amountCents: number; date: string; method: string }[]; balances: { job: Job; paidCents: number; balanceCents: number; installed?: string }[] }`
  - `permitsPage(data, today): { notApplied: Row[]; applied: Row[]; approved: Row[] }`
  - `cemeteriesPage(data, rules): { name: string; ruleBook?: string; sections: { name: string; jobs: number }[]; openJobs: number; totalJobs: number; permitsWaiting: number }[]`
  - `containersPage(data, today): (Container & { jobs: Job[]; days: number; permitsMissing: number })[]` (newest first)
  - `stockPage(stock, data): (StockItem & { setAsideFamilies: string[] })[]`
  - `reportsPage(data, today): { months: { month: string; contracts: number; valueCents: number }[]; cemeteries: { name: string; jobs: number; valueCents: number }[]; stages: …; averages: { label: string; days: number }[] }`
  - `DESIGN_STEPS` moves to `web/lib/crm/design-steps.ts` (the owner's six steps, unchanged text).

- [ ] **Step 1: Write `tests/crm-pages.test.ts`** against `sampleData(TODAY)`: jobs rows = all jobs, newest first, every step text non-empty; clients one row per family, balances add up to the jobs'; booked sorted soonest first and all `scheduled`; designs has six steps in order, each with rows; payments `received` sums to every job's payments and balances only positive; permit groups hold only active jobs and don't overlap; every cemetery in the jobs appears once, Rookwood and Woronora carry their rule book names; containers 31 first, each job in at most one; reports has 12 months ending in TODAY's month whose contracts add up to the jobs signed in them; a job without a container or installation date gives "—" through the step text, never "undefined".
- [ ] **Step 2: Run** `npx vitest run tests/crm-pages.test.ts`. Expected: FAIL (no module).
- [ ] **Step 3: Implement** `pages.ts` and `design-steps.ts`.
- [ ] **Step 4: Run** it again. Expected: PASS.
- [ ] **Step 5: Commit** "Pages: each page's rows from the sample".

### Task 3: The 11 pages draw their tables

**Files:**
- Create: `web/app/sample-shell.tsx`, `web/app/<slug>/<slug>-view.tsx` ×11, `tests/sample-pages.test.ts`
- Modify: `web/app/<slug>/page.tsx` ×11
- Delete: `web/app/placeholder-view.tsx`, `web/lib/placeholders.ts`, `tests/placeholders.test.ts`

**Interfaces:**
- Consumes: Task 2's functions; `dataFor`, `seesMoney`, `money` from `dashboard.ts`.
- Produces: `SampleShell({ title, intro, children })`: the header (menu button, title, "Sample data" badge) and a width-capped column. Each view takes `{ data: CrmData; role: Role; today: string }` plus its own sample list where it has one.

- [ ] **Step 1: Write `tests/sample-pages.test.ts`**: each of the 11 page files contains `await requirePage("<slug>")` and renders its `…View`, none imports a placeholder; with `requirePage` mocked, for every role that `can()` open the page and doesn't `seesMoney`, `JSON.stringify(props)` has no `"priceCents":` other than 0 and no `"amountCents"`; for the owner, Jobs, Clients, Payments and Reports pass money; the six steps keep the owner's titles.
- [ ] **Step 2: Run** `npx vitest run tests/sample-pages.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the shell, the views and the pages; delete the placeholder files.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: PASS, exit 0.
- [ ] **Step 5: Commit** "Pages: the menu's pages show sample data".

### Task 4: Notes and a look in the browser

**Files:** `CLAUDE.md`, `README.md`

- [ ] **Step 1:** Replace the placeholder note in CLAUDE.md with: the pages show invented sample data from `web/lib/crm/sample.ts` through `dataFor`, the Editor stays as it is, never copy real clients. README's layout lines likewise.
- [ ] **Step 2:** Browser check as owner and as drafter (sample accounts): every page has rows, the drafter sees no money, tables scroll inside cards at 760 px.
- [ ] **Step 3: Commit** "Notes: sample data on every page".
