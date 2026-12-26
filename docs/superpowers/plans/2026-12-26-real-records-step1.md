# Real records, step 1: tables and reading — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every CRM page reads its records from Postgres instead of the invented sample, with nothing editable yet and the pages looking as they do today.

**Architecture:** Tables hold the records. Loaders in `web/lib/crm/load.ts` read them into the shapes the page rules already take (`CrmData`, `Enquiry[]`, `ContainerPlans`, `StockItem[]`, `Supplier[]`), so the rules and their tests stay. The sample moves out of `web/` and becomes the source of a "practice records" fill.

**Tech Stack:** Next.js 16, Drizzle ORM 0.45 with committed migrations, Postgres (PGlite in tests), vitest 5, TypeScript 7.

**Spec:** `docs/superpowers/specs/2026-12-26-real-records-design.md` (step 1 of its five). Read it and `CLAUDE.md` first.

## Global Constraints

- Branch `real-records`. Never push or merge to `main`: Coolify deploys `main`.
- No real client data anywhere. The fill uses only the invented sample.
- Nothing connects to the database when a module is imported: use `getDb()` inside functions.
- Tests use PGlite (`tests/helpers/test-db.ts`), never the Mac's Postgres.
- Schema change: edit the schema, run `npm run db:generate`, commit the migration.
- Every page, route and action still calls `requirePage(use)` or `allow(use)` first (`tests/guarded.test.ts`).
- Drafter, site and production get no money from any loader result that reaches a view.
- A stage, a balance, a count or "days waiting" is never stored; the rules work it out.
- Do not change a rule in `dashboard.ts`, `pages.ts`, `line.ts`, `line-pages.ts` or `containers.ts`, or a test of a rule, except where a task says so.
- Dates are `YYYY-MM-DD` strings in the shapes: use `date(..., { mode: "string" })`. Money is whole cents in `integer`.
- A task is done when `npm test` and `npm run typecheck` pass and both reference jobs validate.

## Review Focus

1. An empty database (before `db:demo` runs): every page draws its empty state, none throws. Test in Task 5.
2. `db:demo` run twice: the second run is refused and nothing is doubled. Test in Task 3.
3. Clear then fill again: works, and accounts and sessions are untouched. Test in Task 3.
4. A later day than the fill day (appointments now past, containers now arrived by date): loaders and pages still draw. Test in Task 4.
5. Addresses that no longer exist or are malformed (`/jobs/job-001`, `/jobs/J-12x`, `/clients/haddad`, `/clients/C-99999`): 404, no query error. Test in Task 5.

---

### Task 1: Shapes ready for records (no database yet)

Moves the sample out of the app and gives `Job` what the database will supply, so later tasks swap the source only.

**Files:**
- Create: `web/lib/crm/records.ts`: the types now exported from `sample.ts` and `sample-detail.ts` (`LeadSource`, `Appointment`, `Proposal`, `Enquiry`, `StockItem`, `Supplier`, `Note`, and `JobDetail`, which is `SampleDetail` renamed)
- Move: `web/lib/crm/sample.ts`, `sample-containers.ts`, `sample-detail.ts` → `scripts/demo/` (same file names)
- Modify: `web/lib/crm/dashboard.ts` (`Job`), `web/lib/crm/job-page.ts`, `web/lib/crm/pages.ts`, `web/lib/crm/search.ts`, `web/app/clients/**`, `web/app/jobs/[id]/*`, every file that imports a moved type
- Rename: `web/app/clients/[family]` → `web/app/clients/[id]`
- Test: `tests/job-routes.test.ts`, `tests/job-page.test.ts`, `tests/crm-pages.test.ts`, `tests/search.test.ts`, new `tests/no-sample-in-app.test.ts`

**Interfaces:**
- Produces: `Job` gains `clientId: string` and `email: string`. `clientsPage` groups by `clientId`; `clientPage(data: CrmData, clientId: string, today: string)` selects by `clientId`. Client links are `/clients/${job.clientId}`. `clientSlug` moves to `scripts/demo/sample.ts`; the sample sets `clientId: clientSlug(family)` and `email: sampleEmail(contact)`. `sampleEmail` leaves `pages.ts` for `scripts/demo/sample.ts`.
- Pages still call the sample in this task, imported from `scripts/demo/`. Task 5 removes those imports.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/job-page.test.ts (add)
it("gives every sample job a client id and an email", () => {
  for (const j of sampleData(TODAY).jobs) {
    expect(j.clientId).toBe(clientSlug(j.family));
    expect(j.email).toMatch(/@example\.com$/);
  }
});
it("finds a client by its id, not by a family name", () => {
  const data = sampleData(TODAY);
  const [job] = data.jobs;
  expect(clientPage(data, job.clientId, TODAY)?.family).toBe(job.family);
  expect(clientPage({ ...data, jobs: [{ ...job, clientId: "C-0007" }] }, "C-0007", TODAY)?.email).toBe(job.email);
});
```

Change the existing tests that pin `/clients/<family in lower case>` (`tests/job-routes.test.ts`, `tests/search.test.ts`) to expect `/clients/${job.clientId}`.

- [ ] **Step 2: Run them, expect FAIL** (`clientId` missing): `npx vitest run tests/job-page.test.ts tests/job-routes.test.ts tests/search.test.ts`
- [ ] **Step 3: Make the moves and changes listed under Files and Interfaces.** Use `git mv` so history follows.
- [ ] **Step 4: Run `npm test && npm run typecheck`, expect PASS.**
- [ ] **Step 5: Commit** "Records step 1: client ids and emails on jobs, the sample out of the app's library".

### Task 2: The tables

**Files:**
- Create: `web/lib/db/crm-schema.ts`
- Modify: `web/lib/db/schema.ts` (export `schema` = the four sign-in tables plus the new ones)
- Create (generated): `web/lib/db/migrations/0001_*.sql`
- Test: `tests/crm-schema.test.ts`

**Interfaces:**
- Produces these tables (column names are the builder's; the facts each holds are fixed):

| Table | Holds |
| --- | --- |
| `client` | `number` (serial, unique; shown `C-0001`), family, contact, phone, email, address |
| `lead` | `number` (`L-0001`), client, source, came in, note, standing (`new`, `called`, `appointment`, `proposal`, `won`, `lost`), lost reason |
| `appointment` | lead, day, time, kind, state (`coming`, `done`, `cancelled`) |
| `proposal` | lead, what, amount cents, sent, state (`pending`, `accepted`, `declined`), job (null until accepted) |
| `job` | `number` (`J-0001`), client, cemetery, section, grave, stage, contract date, price cents; deceased, died, stone, pieces (text array), lettering text; the eight tracks as status + since columns with their extras (footings, booked, order code, installation date); the factory record (status, since, factory, asked factories, replies, starts, ready by, attention); the wider plain fields the spec lists |
| `payment` | job, amount cents, method, day, note, recorded by, voided at, void reason |
| `note` | job or lead, text, author (user, null for practice records), author role, written at |
| `factory` | `number` (`F-0001`), name, supplies, place, contact, phone, email, lead weeks, open orders, `makes_monuments` (the two tender factories) |
| `container` | `number` (the company's own, unique), factory, status (`planning`, `confirmed`, `shipped`, `customs`, `arrived`), since, loads on, confirmed on, shipped on, customs on, arrived on |
| `load_line` | job (unique: one line per job), container (null while waiting), factory, product, planned crates, weight, ready; confirmed crates, weight, ready |
| `factory_change` | container, day, from (`us`, `factory`), what, standing, reply text, reply day |
| `stock_item` | `number` (`S-0001`), kind, material, size (three integers, null), on hand, on order |
| `stock_hold` | stock item, job |
| `history` | record type, record id, field, old value, new value, by user (null), by name, at |

- Foreign keys restrict deletes, as the sign-in tables do. Status columns are `text` with a check constraint listing the allowed values.
- `factory.open_orders` is a typed number for now (the sample invents it); it becomes a worked-out count when orders to suppliers exist.

- [ ] **Step 1: Write the failing test**

```ts
// tests/crm-schema.test.ts
it("refuses a second load line for the same job", async () => { /* insert client, job, two load_line rows → second rejects */ });
it("refuses a status the app doesn't know", async () => { /* job with stage "paused" → rejects */ });
it("refuses to delete a client that has a job", async () => { /* delete client → rejects */ });
it("gives jobs running numbers from 1", async () => { /* two inserts → numbers 1 and 2 */ });
```

- [ ] **Step 2: Run, expect FAIL** (tables missing): `npx vitest run tests/crm-schema.test.ts`
- [ ] **Step 3: Write `crm-schema.ts`, export it through `schema`, run `npm run db:generate`.**
- [ ] **Step 4: Run `npm test && npm run typecheck`, expect PASS.**
- [ ] **Step 5: Commit** schema, migration and test: "Records step 1: the CRM's tables".

### Task 3: Practice records: fill and clear

**Files:**
- Create: `scripts/demo/fill.ts`, `scripts/db-demo.ts`
- Modify: `scripts/db-seed.ts` (after the accounts, fill when there are no jobs), `package.json` (`"db:demo": "tsx scripts/db-demo.ts"`)
- Test: `tests/demo-fill.test.ts`

**Interfaces:**
- Consumes: Task 2's tables; `sampleData`, `sampleEnquiries`, `sampleContainerPlans`, `sampleStock`, `sampleSuppliers`, `sampleDetail` from `scripts/demo/`.
- Produces:
  - `fillDemo(db: Database, today: string): Promise<{ clients: number; leads: number; jobs: number; containers: number }>`; throws `Error("This database already has jobs.")` when the job table is not empty. One transaction.
  - `clearDemo(db: Database): Promise<void>`: removes every row of Task 2's tables, keeps `user`, `session`, `account`, `verification`, and restarts the numbers at 1.
  - Numbers are set from the sample's ids, then each sequence is moved past the highest: `job-012` → 12 (`J-0012`), `enquiry-03` → 3, `stock-05` → 5, `supplier-02` → 2. One client per family, numbered in order of first appearance (jobs, then leads).
  - A sample container that is `loading` is stored as `confirmed` when its plan has a confirmed day, else `planning`.
  - Each job's detail comes from `sampleDetail` (deceased, died, stone, pieces, lettering; its notes become `note` rows with the author role and no author).
  - One `history` row, field `created`, by name `Practice record`, for each client, lead, job and container.
- `scripts/db-demo.ts`: with no argument runs `fillDemo(getDb(), todayInSydney())` and prints the counts; with `--clear` asks "Type clear to remove every practice record:" on the terminal (as `scripts/user-create.ts` asks for a password) and runs `clearDemo` only on exactly `clear`. Always `closeDb()`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/demo-fill.test.ts  (TODAY = "2026-12-01")
it("stores every sample record", async () => {
  const counts = await fillDemo(db, TODAY);
  expect(counts.jobs).toBe(sampleData(TODAY).jobs.length);
  expect(counts.leads).toBe(sampleEnquiries(TODAY).length);
  expect(counts.containers).toBe(sampleData(TODAY).containers.length);
});
it("refuses a database that already has jobs, and doubles nothing", async () => {
  await fillDemo(db, TODAY);
  await expect(fillDemo(db, TODAY)).rejects.toThrow("already has jobs");
  expect(await count(db, job)).toBe(sampleData(TODAY).jobs.length);
});
it("clears the records, keeps the accounts, and can fill again from number 1", async () => {
  /* create a user; fill; clear → every CRM table empty, the user still there; fill again → first job number 1 */
});
it("writes one created row of history per client, lead, job and container", async () => { /* count equals the sum */ });
it("gives one client to a family with a lead and a job", async () => { /* no two clients share a family */ });
```

- [ ] **Step 2: Run, expect FAIL** (`fill.ts` missing): `npx vitest run tests/demo-fill.test.ts`
- [ ] **Step 3: Implement `fillDemo` and `clearDemo`, the command and the seed change.**
- [ ] **Step 4: Run `npm test && npm run typecheck`, expect PASS.**
- [ ] **Step 5: Commit** "Records step 1: practice records, fill and clear".

### Task 4: The loaders

**Files:**
- Create: `web/lib/crm/load.ts`, `web/lib/crm/ids.ts`, `tests/helpers/demo-db.ts`
- Test: `tests/load.test.ts`

**Interfaces:**
- Consumes: Task 2's tables; Task 3's `fillDemo` (tests only).
- Produces, in `web/lib/crm/ids.ts`:
  - `shown(prefix: "J" | "C" | "L" | "S" | "F", n: number): string` → `J-0012` (four digits at least)
  - `numberOf(prefix, id: string): number | null`: null unless the id is exactly that prefix, a dash and four or more digits
- Produces, in `web/lib/crm/load.ts` (each takes `db: Database`):
  - `loadCrm(db): Promise<CrmData>`: every job and container. `Job.id` and `clientId` are the shown numbers. Payments: those not voided, oldest first. A container stored `planning` or `confirmed` reads as `loading`.
  - `loadLeads(db): Promise<Enquiry[]>`: leads standing `new`, `called`, `appointment` or `proposal`, with the coming appointment and the pending proposal. `Enquiry.id` is `L-…`.
  - `loadContainerPlans(db): Promise<ContainerPlans>`
  - `loadStock(db): Promise<StockItem[]>`, `loadSuppliers(db): Promise<Supplier[]>`
  - `loadJobDetail(db, id: string): Promise<JobDetail | null>`; null for an id `numberOf` refuses or a job that isn't there. `Note.by` is the author's role label, as today.
- Produces, in `tests/helpers/demo-db.ts`: `demoDb(today: string): Promise<Database>` (a `testDb()` filled by `fillDemo`) and `asStored<T>(sample: T): T`, which rewrites the sample's ids to the stored ones (`job-012` → `J-0012`, and so on, `clientId` → the client's `C-…` number as the fill assigns it).

- [ ] **Step 1: Write the failing tests**

```ts
// tests/load.test.ts  (TODAY = "2026-12-01"; db = await demoDb(TODAY) in beforeAll)
it("reads back the jobs and containers the sample wrote", async () => {
  expect(await loadCrm(db)).toEqual(asStored(sampleData(TODAY)));
});
it("reads back the leads", async () => {
  expect(await loadLeads(db)).toEqual(asStored(sampleEnquiries(TODAY)));
});
it("reads back the container plans, stock and suppliers", async () => {
  expect(await loadContainerPlans(db)).toEqual(asStored(sampleContainerPlans(sampleData(TODAY), TODAY)));
  expect(await loadStock(db)).toEqual(asStored(sampleStock()));
  expect(await loadSuppliers(db)).toEqual(asStored(sampleSuppliers()));
});
it("reads a job's detail, and nothing for an id that isn't one", async () => {
  const [job] = sampleData(TODAY).jobs;
  expect(await loadJobDetail(db, "J-0001")).toEqual(sampleDetail(job, sampleStock()));
  for (const id of ["job-001", "J-12x", "J-99999", "J-0001'--"]) expect(await loadJobDetail(db, id)).toBeNull();
});
it("gives the same page rows as the sample, on the fill day and 30 days later", async () => {
  const [stored, sample] = [await loadCrm(db), asStored(sampleData(TODAY))];
  for (const day of [TODAY, "2026-12-31"]) {
    expect(jobsPage(stored, day)).toEqual(jobsPage(sample, day));
    expect(dashboard("owner", stored, day, {})).toEqual(dashboard("owner", sample, day, {}));
  }
});
it("leaves out a voided payment", async () => { /* void one payment row → gone from loadCrm, balance up by its amount */ });
it("shapes ids", () => {
  expect(shown("J", 12)).toBe("J-0012");
  expect(numberOf("J", "J-0012")).toBe(12);
  expect(numberOf("J", "C-0012")).toBeNull();
});
```

If `toEqual` fails only on the order of rows, fix the loader's order to match the sample's, not the test.

- [ ] **Step 2: Run, expect FAIL** (`load.ts` missing): `npx vitest run tests/load.test.ts`
- [ ] **Step 3: Implement `ids.ts`, `load.ts` and the test helper.** A few queries per loader, joined in memory; no query per job.
- [ ] **Step 4: Run `npm test && npm run typecheck`, expect PASS.**
- [ ] **Step 5: Commit** "Records step 1: loaders from the tables to the page shapes".

### Task 5: The pages on the database

**Files:**
- Modify: the 20 pages and one route that call a sample today (`web/app/{dashboard,jobs,jobs/[id],jobs/new,clients,clients/[id],installations,designs,payments,permits,cemeteries,containers,containers/[number],stock,suppliers,reports,leads,proposals,manufacturing}/page.tsx`, `web/app/api/search/route.ts`)
- Modify: `web/app/page-header.tsx`, `web/app/sample-shell.tsx`, `web/app/dashboard/dashboard-view.tsx` (remove `SampleBadge` and its uses), `web/app/jobs/[id]/job-view.tsx` (`job.email`; the notes line reads "Notes can be written from the next step." instead of mentioning the database)
- Test: `tests/sample-pages.test.ts`, `tests/dashboard-page.test.ts`, `tests/job-routes.test.ts`, `tests/container-routes.test.ts`, `tests/line-pages.test.ts` (wherever a test opens a page), `tests/look-and-feel.test.ts`, `tests/no-sample-in-app.test.ts`, new `tests/empty-db.test.ts`

**Interfaces:**
- Consumes: Task 4's loaders, `demoDb`.
- Each page keeps its order: `requirePage(use)`, then `const db = getDb()`, the loaders it needs (in one `Promise.all`), then `dataFor(role, …)` / `enquiriesFor(role, …)` exactly as now. The dashboard passes no `visits` (the strip already hides the tile when it is undefined). Comments saying "No database yet" go.
- `/jobs/[id]` and `/clients/[id]`: `notFound()` when the id is refused or absent.
- Tests that open a page mock `web/lib/db/index.ts` so `getDb()` returns `await demoDb(TODAY)`, made once per test file.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/no-sample-in-app.test.ts
it("no file under web/ imports the practice sample", () => {
  /* walk web/**/*.ts(x); none contains "scripts/demo" or "/sample" imports */
});

// tests/look-and-feel.test.ts: replace the SampleBadge expectation
expect(read("page-header.tsx")).not.toContain("SampleBadge");

// tests/dashboard-page.test.ts: replace the website-visits test
it("sends website visits to no one until there is a source", async () => {
  for (const role of ROLE_IDS) expect((await sentTo(role)).visits).toBeUndefined();
});

// tests/empty-db.test.ts  (getDb() mocked to a bare testDb(), no fill)
it.each(PAGES)("%s draws with no records", async (slug) => {
  for (const role of ROLE_IDS.filter((r) => can(r, useOf(slug)))) await expect(sentTo(slug, role)).resolves.toBeDefined();
});

// tests/job-routes.test.ts (add; getDb() mocked to demoDb)
it.each(["job-001", "J-12x", "J-99999"])("answers 404 for /jobs/%s", async (id) => { /* page throws Next's notFound */ });
it.each(["haddad", "C-99999"])("answers 404 for /clients/%s", async (id) => { /* same */ });
```

The existing money tests (`tests/sample-pages.test.ts`, `tests/dashboard-page.test.ts`) must pass unchanged in what they assert: only their set-up gains the database mock.

- [ ] **Step 2: Run, expect FAIL:** `npx vitest run tests/no-sample-in-app.test.ts tests/empty-db.test.ts tests/look-and-feel.test.ts tests/dashboard-page.test.ts tests/job-routes.test.ts`
- [ ] **Step 3: Move the pages and the route to the loaders; remove the badge.** If a rule throws on empty data, fix that rule's guard and add a rule test for the empty case.
- [ ] **Step 4: Run `npm test && npm run typecheck && npm run validate -- spec/reference/karaolis.json spec/reference/lezes.json`, expect PASS.**
- [ ] **Step 5: Commit** "Records step 1: every page reads the database".

### Task 6: Try it, and write it down

**Files:**
- Modify: `README.md` (Status; Layout; Commands: `npm run db:demo`, `npm run db:demo -- --clear`; a "Practice records" section; old `monu.aispona.com` → `stonecrm.aispona.com`), `CLAUDE.md` (a "Project notes (added with real records, step 1)" section: loaders in `load.ts`; the sample lives in `scripts/demo/` and no file under `web/` imports it; ids `J-`, `C-`, `L-`, `S-`, `F-`; `db:demo`; pages no longer say "sample"), `.env.example` (`BETTER_AUTH_URL`)

- [ ] **Step 1: Fill the Mac's database:** `npm run db:migrate && npm run db:seed`. Expected: "migrations applied", the five accounts kept or added, then the fill's counts.
- [ ] **Step 2: Browser check.** `npm run web`, sign in as each of the five seed accounts. For each role open the dashboard and every page in its menu, one job, and (owner, office) one client and `/containers`. Expected: the same rows as before the change, no sample badge, no error in the browser console or the server log. As drafter, confirm no price on Jobs or a job page.
- [ ] **Step 3: Run `npm run db:demo` again.** Expected: "This database already has jobs." and exit code 1.
- [ ] **Step 4: Update the three documents.**
- [ ] **Step 5: Run `npm test && npm run typecheck`, then commit** "Records step 1: notes and commands".

## Going live (the owner's steps, after the branch is reviewed)

1. Confirm Coolify backs up the app's Postgres.
2. Merge `real-records` into `main` and push: Coolify deploys, and the container applies the new migration on start.
3. In Coolify's terminal for the app: `npm run db:demo`. Until then every page shows its empty state.
