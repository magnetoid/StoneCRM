# Container manager Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/containers` shows the board, the waiting jobs and the chosen container on one page, as in the
client's mockup, with a colour per job in the load plan; no sample container is over the weight limit.

**Architecture:** `?container=N` on `/containers` picks the container (default: next to load). The view
that was `/containers/[number]` becomes a section of the Containers page; `/containers/[number]` forwards.
Colours are eight `--series-N` theme tokens, used only by the load plan and its table swatches.

**Tech Stack:** Next.js 16 App Router (server pages), Tailwind 4, shadcn/ui, vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-container-manager-design.md`

## Global Constraints

- Every page calls `requirePage(use)` first; every page folder keeps a `loading.tsx` (tests/guarded, tests/loading).
- Jobs reach views only through `dataFor(role, …)`; no price or payment for production.
- Rows that open a job are `ClickableRow`s (tests/container-view walker).
- Series colours, light page only, in this order: `#257de0 #f47230 #00b894 #f2a600 #ee7fac #008a17 #6a4ce2 #ec4647`.
  Labels in a block: white, `#0b0b0b` on slot 4 (yellow). A ninth job and later: `bg-chart-2`.
- Weight limit 24,000 kg (`WEIGHT_LIMIT_KG`).
- Sample data stays invented and the same on every load.

## Review Focus

1. `?container=` given twice (an array), empty, `0030`, `abc`, or a number with no container: "not found".
2. An emptied container chosen from the table (e.g. 20): no card outlined, its section still draws.
3. No container loading, or no card on the board at all: the default falls back, or no section draws.
4. A container with more than eight jobs: slots 1–8 coloured, the rest grey, labels still readable.
5. The weight fix holds for other days, not just the test's `TODAY`.

---

### Task 1: No sample container over the weight limit

**Files:** Modify `web/lib/crm/sample.ts` (`generated`, its call); Test `tests/containers.test.ts`.

- [ ] **Step 1: Write the failing test** in `tests/containers.test.ts`:
  `it("keeps every sample container within the weight limit, on any day")` — for each of
  `["2026-12-01", "2026-12-06", "2027-03-15"]`: `data = sampleData(day)`, `plans = sampleContainerPlans(data, day)`;
  for each plan, `sum((l.confirmed ?? l.planned).weightKg) <= WEIGHT_LIMIT_KG` (message: container number and kg).
- [ ] **Step 2: Run** `npx vitest run tests/containers.test.ts -t "weight limit"`. Expected: FAIL naming 26.
- [ ] **Step 3: Implement.** `generated(earlier: Job[], …)` (call site passes `jobs`; `written` becomes
  `earlier.length`). Inside, a `Map<number, number>` of jobs per container seeded from `earlier`; `finished`
  takes the newest of 26…18 that arrived at least a week before the install and has fewer than `ROOM` jobs
  (start at 7; lower until Step 4 passes), and counts the job in.
- [ ] **Step 4: Run** the test, then `npm test`. Expected: PASS, suite green (fix any test that pinned 26's jobs).
- [ ] **Step 5: Commit** `Sample: no container over the weight limit`.

### Task 2: The next container to load

**Files:** Modify `web/lib/crm/containers.ts`; Test `tests/containers.test.ts`.

**Produces:** `nextToLoad(data: CrmData, plans: ContainerPlans, today: string): number | undefined`.

- [ ] **Step 1: Failing tests:** with the sample on `TODAY` → `30`; with the loading containers removed from
  `data.containers` (and their plans) → the first card of the board in column order (29, at sea); with no
  containers at all → `undefined`.
- [ ] **Step 2: Run** `-t "next to load"`. Expected: FAIL, `nextToLoad` not exported.
- [ ] **Step 3: Implement:** the loading containers on the board (planning and confirmed columns) with a
  plan, soonest `loads` first; else the first card in `COLUMNS` order; else `undefined`.
- [ ] **Step 4: Run.** Expected: PASS. **Step 5: Commit** `Containers: the next container to load`.

### Task 3: A colour per job

**Files:** Create `web/app/containers/series.ts`; Modify `web/app/globals.css` (tokens `--series-1..8`, `--color-series-N`);
Move `web/app/containers/[number]/load-plan.tsx` → `web/app/containers/load-plan.tsx`; Test `tests/container-view.test.ts`.

**Produces:** `seriesClass(index: number): string` (`"bg-series-1"` … `"bg-series-8"`, then `"bg-chart-2"`),
`seriesInk(index: number): string` (`"text-[#0b0b0b]"` for index 3, else `"text-white"`). Index is 0-based.

- [ ] **Step 1: Run the palette validator** on the eight colours, `--mode light --surface #ffffff`; record the result in the ledger.
- [ ] **Step 2: Failing tests:** `seriesClass(0) === "bg-series-1"`, `seriesClass(7) === "bg-series-8"`,
  `seriesClass(8) === "bg-chart-2"`, `seriesInk(3)` near-black; a render of `LoadPlan` with nine lines has
  nine blocks whose classes include `bg-series-1` … `bg-series-8`, `bg-chart-2`, in order.
- [ ] **Step 3: Run.** Expected: FAIL (module missing).
- [ ] **Step 4: Implement** `series.ts`, the tokens, and `LoadPlan` using them (block label ink from `seriesInk`).
- [ ] **Step 5: Run.** Expected: PASS. **Step 6: Commit** `Containers: a colour per job in the load plan`.

### Task 4: One page

**Files:** Create `web/app/containers/container-detail.tsx` (from `[number]/container-view.tsx`, without `SampleShell`;
exports `ContainerDetail`, `Candidates`); Modify `containers-view.tsx`, `container-board.tsx`, `containers/page.tsx`,
`containers/[number]/page.tsx`, `jobs/[id]/page.tsx`; Delete `[number]/container-view.tsx`;
Tests `tests/container-routes.test.ts`, `tests/container-view.test.ts`.

**Consumes:** `nextToLoad`, `containerPage`, `seriesClass`.

- [ ] **Step 1: Failing route tests** (mock `redirect` to throw `REDIRECT:<url>`; pages get `searchParams`):
  - `/containers` with `{ container: "30" }` sends `chosen.container.number === 30`; with none, `30`; with
    `"20"`, `chosen.column === null`.
  - `"999"`, `"abc"`, `"0030"`, `"0"`, `""`, `["30","31"]` → NOT_FOUND.
  - production: no `priceCents` above 0, no `amountCents`, family present.
  - `/containers/[number]` with `30` → `REDIRECT:/containers?container=30#container`; `999`, `abc` → NOT_FOUND.
  - job page `containerHref === "/containers?container=30#container"` for roles that may open Containers.
- [ ] **Step 2: Run** `npx vitest run tests/container-routes.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the pages:** `containers/page.tsx` reads `(await props?.searchParams)?.container`,
  checks `/^[1-9]\d{0,5}$/`, falls back to `nextToLoad`, passes `chosen` (`ContainerView | null`) and
  `families`. `[number]/page.tsx`: guard, check, `redirect(...)`. Job page: new href.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Failing render test** in `tests/container-view.test.ts`: `Board` with `chosen={30}` renders
  the 30 card with `aria-current="true"` and `href="/containers?container=30"`, and no other card current;
  `ContainerDetail` renders a swatch with `bg-series-1` beside the first job's code.
- [ ] **Step 6: Implement the view:** `ContainersView` = shell (title, intro), `Board chosen`, `WaitingCard`,
  `<section id="container">` with `ContainerDetail` (heading "Container N", stage badges, factory line), the
  "Every container" table (links `?container=N#container`), the sample note. No `Figures`. Cards:
  `scroll={false}`, outlined when chosen. Jobs table: swatch per row from `seriesClass(i)`.
- [ ] **Step 7: Run** `npm test` and `npm run typecheck`. Expected: green.
- [ ] **Step 8: Commit** `Containers: the board and the chosen container on one page`.

### Task 5: Notes and a look

- [ ] **Step 1:** CLAUDE.md container notes: one page with `?container=`, `/containers/<n>` forwards, the series
  colours are only for jobs in a load plan. Update `docs`' old design's link if it names `/containers/<number>` as the page.
- [ ] **Step 2:** Preview: `/containers`, click card 31 (board stays, outline moves, section changes), a table
  row (scrolls to the section), `/containers/28` forwards; screenshot.
- [ ] **Step 3: Commit** `Project notes for the container manager`.
