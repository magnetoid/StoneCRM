# Real records: the CRM pages on the database — design

Date: 2026-12-26. Size: a project, built in small steps the owner reviews one at a time.
Status: approved by the owner on 2026-12-26. It replaces step 2 of `2026-11-30-crm-design.md` and keeps that
design's rules wherever this one is silent. Read from `main` at 9b509b2.

## Intent

Every CRM page in StoneRM shows invented records that nobody can change. The owner wants the app to become
the tool the staff work in: a lead comes in, becomes a proposal, becomes a job, the job moves through design,
the factory, a container, customs, the warehouse and installation, and money is recorded on the way. This
design puts real records behind the pages that exist and adds saving, one area at a time.

The staff still work on invented records in this phase. The company's own jobs come in with the import, which
is the next phase and its own design.

## What exists

- Every page takes its rows from pure functions in `web/lib/crm/` (`dashboard.ts`, `pages.ts`, `line.ts`,
  `line-pages.ts`, `containers.ts`, `job-page.ts`, `search.ts`), over these shapes: `CrmData`
  (`{ jobs: Job[], containers: Container[] }`), `Enquiry[]`, `ContainerPlans`, `StockItem[]`, `Supplier[]`.
  Tests pin the rules.
- The shapes are filled by `sampleData(today)`, `sampleEnquiries(today)`, `sampleContainerPlans(data, today)`,
  `sampleStock()`, `sampleSuppliers()`. What a job lacks (deceased, stone, pieces, notes) is made up by
  `sampleDetail`. 27 pages and one route import a sample.
- A job's stage on the line, days waiting, balances and every dashboard list are worked out, never stored.
- The database has four tables, all for sign-in (Drizzle, migrations committed, PGlite in tests).
- `/jobs/new` checks its form (`newJobProblems`) and saves nothing.
- Roles and the guard are done: `requirePage(use)` and `allow(use)` on every page, route and server action.

## Decided by the owner (earlier designs)

- The app's own Postgres database holds the records.
- Five roles. Drafter, site and production never see prices or payments, on screen or in what a page sends.
- Nothing is deleted: a job is cancelled, a payment is voided, history is never rewritten.
- The Australian side does not edit what the factory confirmed for a container: it asks for a change.
- No real client data in git, tests, seeds or sample data.

## Goals

1. Every page beside the menu reads the database. No page imports a sample.
2. Staff can save, by role: leads, appointments, proposals, jobs, a job's tracks, payments, notes, the factory
   record, containers and their load plans, factory updates and change requests.
3. Every change is kept in history: who, when, which field, from what to what.
4. The live site holds a set of invented records the staff can practise on, and a way to clear them before
   the import.

Done when: on the live site, each role can sign in and together carry one invented family from a new lead to
the final payment, and every write outside a role's rights is refused by the server.

## Non-goals (later, each its own design)

- Importing from Monday.com and the spreadsheet.
- Linking a job to its monument design, and the cemetery check on the job.
- File uploads, PDFs, Xero, email and text messages, a client page, leads arriving from the website.
- Janus reading or changing records.
- Editing stock, suppliers and cemeteries (they are read from the database, changed later).
- Reports beyond what `/reports` shows today.

## Anti-goals

- A page that shows a number the rules did not work out (a stored stage, a stored balance, a stored count).
- A write that leaves no history row, or a history row written outside the change's transaction.
- Money reaching drafter, site or production through any loader, action result or search answer.
- The invented practice records mixing with the company's real ones after the import.
- Rewriting the page rules or loosening the tests of a rule to fit the database. Tests that pin the sample
  itself (the sample badge, `job-001` ids, `/clients/<family>`, website visits being sent) change with what
  they pin; see "Tests that change".

## Approaches

- **A. Tables under the existing shapes (chosen, my call).** Proper tables hold the records. A small set of
  loaders reads them into the shapes the rules already take, so the rules, the pages and their tests stay.
  Saving goes through server actions that check the role, write the change and its history in one
  transaction, then the page reloads. The cost: a page loads every job to draw itself. The company's
  board has jobs in the hundreds, so this is cheap; history shown on a page gets a limit.
- B. Each page asks the database for exactly its rows. Fastest at a size the company does not have. It means
  writing every rule again in SQL and losing the tests that pin them.
- C. Each job stored as one JSON document. Quick to build, since the shape exists. But nothing stops a broken
  record, money and history are hard to total and check, and the import and reports get harder.

## Design

### Records (my calls unless marked)

- **Client.** The family: family name, contact person, phone, email, address. A lead and a job each point to a
  client, so a family that comes back is one client with several jobs. The contact is held once, on the
  client: changing a phone number changes it on every job of that family. `/clients` lists clients that have
  at least one job (a family with only a lead stays on `/leads`), no longer jobs grouped by name. A client's
  address becomes `/clients/<client id>`.
- **Lead.** Client, source (the five on `/leads` today), the day it came in, a note, and its standing: new,
  called, appointment, proposal, won, lost. Won and lost are new: a lead leaves the lists when its proposal is
  accepted or when the office marks it lost with a reason. The line counts only the first four, as today.
- **Appointment.** Lead, day, time, kind (yard visit, home visit, concept review), and whether it is still to
  come, done or cancelled.
- **Proposal.** Lead, what is proposed, amount, day sent, and pending, accepted or declined. Accepting one
  opens the new-job form filled in from the lead (same client, the amount as the price, today as the
  contract date). The job exists only when that form is saved; the same save marks the proposal accepted and
  the lead won, in one transaction. Leaving the form changes nothing, and a proposal already accepted cannot
  be accepted again. A job can still be created without a lead.
- **Job.** Everything `Job` holds today, plus what `sampleDetail` and the new-job form add: deceased, date of
  death, stone, pieces, lettering text, email. Each track keeps its status and the day it last changed, as
  columns on the job; the server sets the day when the status changes. The factory record (`making`) is
  columns too: tender (asked of which factories, replies), accepted (factory, start day), working (factory,
  ready by, attention note).
  The wider record in the CRM design (invoice number, fees, contractor, Xero entry, photo size, icon kind,
  grave number checked) is added as plain fields on the job page, with no rule attached yet.
- **What counts as money.** Price, payments, deposit, balance, fees, permit price, invoice number, Xero
  entry, payment route, contractor cost and proposal amounts, and the history rows of those fields. `dataFor`
  and the loaders leave all of it out for drafter, site and production. Production sees a permit's status
  and whether it is paid, not what it cost.
- **Stage.** Owner and office change it. One thing follows by itself: when the site marks an installation
  installed, an active job becomes "installed" (history says it followed), so it reaches "payments to
  chase" without waiting for the office. Completed and cancelled are always set by hand.
- **Job number.** Jobs get a running number shown as `J-0001` (the sample's `job-001` goes). The factory's
  order code stays its own field, typed by production.
- **Payment.** Job, amount in cents, method, day, note, who recorded it; voided with a reason, never removed.
  Balance = price − payments not voided.
- **Note.** Job or lead, text, author, time. Replies are left out for now. Notes and history show the
  person's name and role. (The sample showed roles only because it must not carry staff names; real records
  need to say who.) The practice records' notes and history are signed "Practice record" with a role.
- **Factory.** The factories and other suppliers of `/suppliers` in one table; tenders and containers point
  to it.
- **Container.** Number, factory, status (planning, confirmed with factory, shipped, customs, arrived), the
  day of each step, the planned loading day and the day the factory confirmed. `Container.status` keeps its
  four values for the rules: planning and confirmed both read as "loading".
- **Load line.** One per job at most: a job travels in one container, and putting it in a second is
  refused. Container (or none yet, for "jobs waiting"), job, product, planned crates, weight and ready
  day, and the factory's confirmed crates, weight and ready day. Production types the planned figures; the
  confirmed ones are typed only as part of a factory update.
- **Factory change.** Container, day, from us or from the factory, text, standing (waiting, accepted,
  declined, update), the reply and its day. A factory update that changes a figure names the job's order
  code, as the sample's tests already require.
- **Stock item.** As `StockItem`, with the jobs it is set aside for. Read only in this phase.
- **History.** One table for every record: which record, which field, old value, new value, who, when.
  Creating a record writes one row. Written in the same transaction as the change.

### Reading

- `web/lib/crm/load.ts` (new) holds the loaders: `loadCrm(db)` → `CrmData`, `loadLeads(db)` → `Enquiry[]`,
  `loadContainerPlans(db)`, `loadStock(db)`, `loadSuppliers(db)`, `loadJobDetail(db, id)` (replaces
  `sampleDetail`). Each page calls the loaders it needs, then `dataFor(role, …)` and `enquiriesFor(role, …)`
  exactly as now.
- `loadCrm` reads every job, open and closed, because Reports, Cemeteries and a client's page count over all
  of them. That is right for the practice records and for a board of hundreds or a few thousand jobs; the
  import design measures the real size and narrows the loaders if needed.
- The sample files move to `tests/` and the seed. `SampleBadge` and the "sample" wording leave the pages.
- Website visits on the dashboard strip have no source yet. The tile is hidden until one exists.

### Saving

- Server actions in their own `"use server"` files, one file per area, each starting with `allow(use)`.
  New uses in `roles.ts`, following the CRM design's table:

  | Use | Owner | Office | Drafter | Site | Production |
  | --- | --- | --- | --- | --- | --- |
  | Change leads, appointments, proposals | yes | yes | no | no | no |
  | Create a job, change client, grave, order and money, record or void payments, change the stage | yes | yes | no | no | no |
  | Change drawings and lettering | yes | yes | yes | no | no |
  | Change measurement, footings, installation | yes | yes | no | yes | no |
  | Change photo, icon, permit, order, the factory record | yes | yes | no | no | yes |
  | Containers: create, load, status, factory updates, change requests | yes | yes | no | no | yes |
  | Write notes | yes | yes | yes | yes | yes |

- Each track changes through a small menu on the job page that offers only the next sensible statuses
  (drawings sent → approved or changes requested). Owner and office can set any status, to correct mistakes.
- Editing happens where the record is shown: the job page for a job, `/leads` and `/proposals` for theirs,
  the container on `/containers`. Forms are shadcn dialogs or sheets, not new pages, except `/jobs/new`.
- Two people saving the same field: the later one wins, and history shows both. No locking.
- A refused or failed save says why in the form and changes nothing.

### Practice records and going live

- `npm run db:demo` fills an empty database with the present invented records (everything the sample returns today: about 100 jobs over two years, leads, containers,
  stock, factories), with dates counted from the day it runs. It refuses a database that already has jobs.
- `npm run db:demo -- --clear` removes every business record and its history, and keeps the accounts. It asks
  for the word "clear" and is the one exception to "nothing is deleted". The import design will require an
  empty database, so practice records cannot mix with real ones.
- The owner runs both from Coolify's terminal, like `user:create`. Locally, `db:seed` runs the same fill.
- Migrations run when the container starts, as now.

### Steps

Each step is reviewed by the owner on the live site before the next one starts.

1. **Tables and reading.** All tables, the loaders, `db:demo`, every page on the database. Nothing can be
   changed yet; the pages look as they do today, minus the sample badges.
2. **The job page.** Change tracks and fields by role; notes; the History section.
3. **New job and money.** `/jobs/new` saves; record and void payments; change the stage.
4. **Leads and proposals.** Add and change a lead, book appointments, send a proposal, accept it into a job,
   mark a lead lost.
5. **The factory and containers.** The factory record on a job; create a container; plan loads; record
   factory updates and change requests; move a container through its steps.

### Testing

- Loaders: a PGlite database filled by the demo fill gives the same page rows as the sample does today
  (the existing page tests run against both until the sample retires from the pages).
- Every action: allowed roles succeed, the others get 403 and nothing changes; one history row per changed
  field with the right before and after values; `tests/guarded.test.ts` covers the new files.
- Money: no loader or action result carries prices or payments for drafter, site or production.
- Edges: balance with voided payments; accepting a proposal twice; a job put in two containers; a container
  over 24,000 kg (warned, not refused, as on the board today).
- A browser check after each step, signed in as each role it touches.

### Tests that change

- `tests/look-and-feel.test.ts`: the sample badge is gone.
- `tests/dashboard-page.test.ts`: website visits are no longer sent.
- `tests/job-routes.test.ts`: client pages open by client id; `clientSlug` retires.
- Tests that pin `job-001` ids keep them inside the sample; the fill gives each job its `J-0001` number and
  maps stock's set-aside jobs to the new ids.

## Left to the builder

Table and column names, the exact dialogs and their layout within shadcn/ui, how the loaders' queries are
written, id formats other than the job number, the limit on history shown per page, and the wording of
refusals.

## Known risks

- The client has not yet said what is wrong with the sample pages. A correction after step 1 may mean a
  migration. Steps are small so that this stays cheap.
- Loading every job per page is right up to a few thousand. If the import brings more, the loaders narrow
  per page (approach B, for those pages only).
- `/clients` changes from families grouped by name to client records. Two jobs for the same family typed as
  two clients show as two rows until someone merges them; merging is not in this phase.
- Coolify's Postgres needs backups before staff rely on what they type, even on practice records.
