# Container management implementation plan

> For agentic workers: executed inline (superpowers:executing-plans), test first, one commit per task.

**Goal:** the client's container mockup inside StoneCRM as read-only sample views: a board by stage on
`/containers`, a page per container, planned vs confirmed per job, and the changes with the factory.

**Spec:** `docs/superpowers/specs/2026-12-05-container-management-design.md`

## Global constraints

- Sample data and views only: no saving, no server actions, no buttons that look like they send.
- No money on any container view; pages pass jobs through `dataFor(role, …)`.
- Every page calls `requirePage("containers")` first and has a `loading.tsx`.
- Board columns agree with the line: loading → Planning or Confirmed, shipped → At sea, customs → With
  customs, arrived with a job not installed (`containersPage(...).inWarehouse`) → In warehouse.
- Colour only where it says something (`Tone`); the load plan uses the chart greys.

## Review focus

1. A container with no plan, or a plan with no lines: the board and page must still render.
2. Planned vs confirmed: a difference with no factory update explaining it, or the reverse.
3. A request still waiting must not change the loading date or the figures.
4. Roles without money: nothing priced in what the page sends.
5. An unknown or non-numeric container number in the URL: 404, not a crash.

## Task 1: rules and sample (`web/lib/crm/containers.ts`, `web/lib/crm/sample-containers.ts`)

Interfaces produced:
- `WEIGHT_LIMIT_KG = 24_000`; `Load = { crates; weightKg; ready }`;
  `PlanLine = { jobId; code; product; planned: Load; confirmed?: Load }`;
  `FactoryChange = { date; from: "us" | "factory"; what; standing: "waiting" | "accepted" | "declined" | "update"; reply? }`;
  `ContainerPlan = { number; factory; loads; confirmed?; lines; changes }`;
  `ContainerPlans = { plans: ContainerPlan[]; waiting: (PlanLine & { factory })[] }`.
- `sampleContainerPlans(data: CrmData, today): ContainerPlans`.
- `containerBoard(data, plans, today)` → `{ columns: { id, title, cards: BoardCard[] }[]; waiting }`.
- `containerPage(data, plans, number, today)` → `ContainerView | null`.

Tests (`tests/containers.test.ts`): plans match the jobs in each container; waiting is the jobs being made;
each difference has a factory update naming the job's code and none without; board columns agree with the
line and `containersPage`; weights and fullness add up; badges (confirmed, change waiting, late at sea);
page statuses, candidates and reasons, changes newest first, unknown number is null; no money.

## Task 2: the board on `/containers`

`ContainersView` draws the board (cards link to `/containers/<n>`), the waiting jobs, then the existing
table. Checked in the browser for owner, office and production.

## Task 3: the page per container

`web/app/containers/[number]/{page,loading,container-view}.tsx`; the load plan bar in `charts.tsx`
style; the job page links its container for roles that may open Containers. Tests: the route is guarded and
has a loading page (existing walkers), an unknown number gives 404.

## Task 4: notes

CLAUDE.md project notes, memory, final review by a fresh reviewer, fix pass.
