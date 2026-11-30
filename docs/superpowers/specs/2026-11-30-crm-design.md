# Monument CRM: logins, jobs and role dashboards — design

Date: 2026-11-30. Size: a project, built in small steps the owner reviews one at a time.

## Intent

Metropolis Monuments runs its jobs today in three places: a Monday.com board ("Monuments"), a production
spreadsheet ("TESTING SPREADSHEET"), and a paper tax invoice that is also the order form. The owner wants this
app to become the full monument CRM: one place for each job from contract to final payment, next to the
monument's design. Each staff member signs in and lands on a dashboard with what their role needs.

## Decided by the owner

- The app becomes the full monument CRM (it replaces the Monday.com board and the spreadsheet; the import of
  real data is a later step).
- Five user types, each with its own start dashboard:
  1. **Owner:** money owed, overdue payments, new contracts, jobs per stage, containers on the way.
  2. **Office (sales and follow-ups):** everything waiting on a client (drawings or lettering not approved,
     with days waiting), payments to chase, permits not approved.
  3. **Drafter:** drawings and lettering layouts to make, changes clients asked for.
  4. **Site and installation:** measurements to do, jobs that need footings, installations ready to go
     (container arrived, permit approved).
  5. **Production and ordering:** jobs ready to order from China, photos and icons to order, what is in each
     container.
- The data lives in the app's own Postgres database (approach A below).
- Dashboards are built and tested on made-up data first. Real data comes in only after login is live.
- After the dashboards were built without a database, the owner chose "Real database and logins" as the next
  step.

## What exists already (main, 5645f1d)

- `web/lib/crm/dashboard.ts`: the five roles, a `Job` shape, and the rule for every dashboard list, as pure
  functions over `{ jobs, containers }` and today's date. `tests/crm-dashboard.test.ts` pins them.
- `web/lib/crm/sample.ts`: 32 invented jobs and five containers.
- `/dashboard`: each role's dashboard on the sample jobs, with a "Viewing as" switch standing in for logins.
- The editor at `/`, Library at `/library`, Janus at `/janus`, the chat route `/api/janus/chat`, and the build
  action that writes to `queue/`. All are public today.

## Inputs read

- Monday.com export (`~/Downloads/CRM FIELDS.xlsx`): board "Monuments", groups Active clients, Installed &
  Chase Payment Stage, Completed, Cancelled Clients; 32 job columns (money, permit, lettering, footings, order,
  cemetery, section, plot, contractor, photos, attachments); sub-items are progress payments (amount, method,
  date, attachment); an "updates" sheet is the staff notes log with replies.
- Production spreadsheet (`~/Downloads/TESTING SPREADSHEET.xlsx`): one row per job with container number
  (21–31 or stock), drawings sent / approved, lettering layout sent / approved ("waiting for lettering"), photo
  and icon status (ordered, received, sent for approval, sizes such as "11x15 O"). Sheet "Con 28" adds a job
  code `TAN-YYMMDD-N`, footings (confirmed from site measurement), permit applied (done before the container
  leaves China) and permit approved (the cemetery emails a copy).
- Tax invoice / order form (`~/Downloads/Metropolis_Monuments_Invoice_Printable.pdf`): client, address, phone,
  email, cemetery, section, grave number, deceased name, date of death, photo shape (rectangle or oval),
  materials, headstone, kerbing, ledger, edging, gold/silver/other lettering, photo size, kandilli box, vases,
  niche unit, name on front kerb, free description, sub total, GST, total, deposit, balance, signature. Terms:
  deposits are non-refundable; works are paid within 14 days of completion.
- The two cemetery rule books are the ones `rules/cemetery-rules.json` already uses.
- These files hold real client data. They are read on the dev Mac only and are never copied into the repo.

## Goals

1. **Login and roles.** Every page and API route needs a signed-in user, including the editor, Library, Janus
   and the chat and build routes. The owner creates staff accounts (name, email, password, role) and can
   deactivate them. There is no public sign-up. The first owner account is made with a command on the server.
2. **Jobs.** A job record holding everything in the inputs above, a jobs list with search and filters, and a
   job page where staff see and change a job, record payments and write notes. Every change is kept in the
   job's history.
3. **Dashboards on real data.** After signing in, each person lands on their role's dashboard, read from the
   database through the existing rules in `web/lib/crm/dashboard.ts`; each row links to the job page. The
   owner keeps the "Viewing as" switch to open any other role's dashboard; everyone else sees only their own.

## Non-goals (later, each its own design)

- Importing the real jobs from Monday.com and the spreadsheet (step 4).
- Files: uploading contracts, drawings, permits and photos. For now a job can hold links.
- Xero: invoices and payments stay in Xero; the job records what was paid.
- Producing the tax invoice or other documents as PDF.
- Emailing or texting clients, and a client-facing approval page.
- Calendars beyond an installation date.
- Linking a job to its monument design (spec) and the cemetery rule check. The saved-jobs step of the Janus
  design will store specs in this database, linked to the CRM job.
- Janus working with CRM data. It comes through the app's door, as in the Janus design.

## Anti-goals

- No public sign-up and no page or API route that answers without a session.
- No real client data in git, in test fixtures, or on a site without login.
- Nothing is deleted: a job is cancelled, a user is deactivated, and history is never rewritten.
- No double entry once the import is done: Monday.com and the spreadsheet are retired for imported jobs.

## Approaches

- **A. The app's own Postgres database (chosen by the owner).** One job record holds the client, the money,
  every production track and later the design. Several staff can work at once. Coolify runs Postgres next to
  the app on the company's server, with backups. Janus can later reach the same data through the app's door.
- B. A single database file (SQLite). Simpler to run, but backups need care and it is harder to grow; it saves
  little since Coolify already runs Postgres.
- C. Monday.com stays the database and the app only shows dashboards. No data moves, but it keeps two tools,
  depends on Monday's limits and price, and the container, drawing and lettering tracking is not in Monday.

## Design

### Changes to earlier decisions

- The Janus design listed "company login, roles, or a database" as a non-goal and planned saved jobs as files.
  This design replaces that non-goal: the database and login here are what saved jobs will use.
- The site at monu.aispona.com stops being public: with step 1 deployed, nothing shows without signing in.

### Pages and menu

- `/login` is the only page open without a session, plus the sign-in API it posts to and `/api/health`, which
  answers "ok" and nothing else, for Coolify's health check (my call; it shows no data).
- Signing in lands on `/dashboard`. The editor stays at `/` (my call: moving it would change links and tests
  for no gain now that the dashboard has its own address).
- `/jobs` lists jobs; `/jobs/new` creates one; `/jobs/<id>` shows and changes one.
- `/containers` lists containers and their jobs. Production creates a container, puts jobs in it, and marks it
  shipped or arrived with the date.
- `/users` (owner only) manages staff accounts.
- The menu shows Dashboard, Jobs, Containers, Editor, Library, Janus, and Users for the owner, plus the
  signed-in name and Sign out. A role sees only the pages it may use (table below).

### Who can do what (my proposal; the owner can change it)

| | Owner | Office | Drafter | Site | Production |
| --- | --- | --- | --- | --- | --- |
| See all jobs | yes | yes | yes | yes | yes |
| See prices and payments | yes | yes | no | no | no |
| Create jobs, change client and money, record payments | yes | yes | no | no | no |
| Change drawings and lettering tracks | yes | yes | yes | no | no |
| Change measurement, footings, installation | yes | yes | no | yes | no |
| Change photo, icon, order, container, permit | yes | yes | no | no | yes |
| Create containers, mark them shipped or arrived | yes | yes | no | no | yes |
| Change the stage | yes | yes | no | no | no |
| Correct a job field, void a payment | yes | yes | no | no | no |
| Write notes | yes | yes | yes | yes | yes |
| Use the editor and Library | yes | yes | yes | no | no |
| Use Janus chat (costs model usage) | yes | yes | yes | no | no |
| Send a design to SketchUp (Build) | yes | no | yes | no | no |
| Manage users | yes | no | no | no | no |

The server enforces this on every page, read and write, the chat and build routes included; hiding a button
is not enough.

### The job record

- **Job name:** usually the family name, as Monday's "Name" column.
- **Client:** contact person, phone, email, address.
- **Grave:** deceased name, date of death, cemetery, section, grave number (plot), and whether the grave number
  has been checked (Monday's "Check Grave #").
- **Number of jobs:** Monday's "No. of Jobs", kept as a number until the company says what it counts.
- **Order (from the invoice):** materials, headstone, kerbing, ledger, edging, lettering (gold, silver or
  other), photo size and shape, kandilli box, vases, niche unit, name on front kerb, description.
- **Money:** contract date, invoice number, price including GST, whether fees are included, permit price,
  payment route (Xero, cash or part cash), Xero entry, contractor and contractor cost. Payments are separate
  records: amount, method, date, note, who recorded it. The deposit is the first payment. Balance = price −
  payments that are not void. Amounts are whole cents in AUD, including GST.
- **Corrections (my call):** a wrong field is simply changed, and the change writes a history row holding the
  old and new value. A wrong payment is voided with a reason: it stays on the job, shown struck through, and
  leaves the balance. History rows themselves are never changed.
- **Stage:** Active, Installed & chase payment, Completed, Cancelled (Monday's groups). Staff change it.
- **Tracks.** Each holds a status and the date it last changed, so dashboards can show days waiting:
  - Drawings: not started → sent → approved, or changes requested (which goes back to the drafter).
  - Lettering: waiting for lettering → provided → layout sent → approved, or changes requested.
  - Photo: not needed, to order, ordered, received, sent for approval, approved; with size and shape.
  - Icon: not needed, to order, ordered, received, sent for approval, approved; with kind (ceramic, mosaic,
    etching).
  - Site measurement: to do → done; footings required yes / no.
  - Permit: not applied → applied → approved; paid yes / no.
  - Order: not ordered → ordered (with the production code `TAN-YYMMDD-N`).
  - Installation: not scheduled → scheduled (with date) → installed (with date).
- **Container or stock:** a job is put in a container, or marked as made from stock (the spreadsheet's
  "stock"). A container has a number and a status: loading, shipped (with date), arrived (with date). Arrival is
  what makes a container job ready to install.
- **Stock jobs (my call):** they are never ordered from China, so they never appear in "ready to order". One is
  ready to install once drawings and lettering are approved, the site is measured and the permit is approved.
  This changes the rule in `web/lib/crm/dashboard.ts` and adds tests.
- **Notes:** text, author, time, and replies, like Monday's updates.
- **History:** who changed which field, from what to what, and when. Written in the same transaction as the
  change.

### The dashboards (my proposal; the owner can change the lists)

Each dashboard is a set of short lists, each with a count, oldest first, each row linking to the job. "Days
waiting" counts from the track's last change.

- **Owner:** total owed (balances of jobs not cancelled); overdue (installed more than 14 days ago with a
  balance); contracts this month (count and value); jobs per stage; containers shipped and not arrived, with
  their job counts. The "Viewing as" switch opens the other four dashboards.
- **Office:** drawings sent, not approved; lettering waiting for lettering or layout sent, not approved; photos
  and icons sent for approval; payments to chase (stage Installed & chase payment with a balance); permits
  applied, not approved.
- **Drafter:** drawings to make (not started or changes requested); lettering layouts to make (lettering
  provided, or layout changes requested).
- **Site:** measurements to do; footings required and not installed; ready to install (container arrived,
  permit approved, not installed); installations scheduled in the next 14 days.
- **Production:** ready to order (drawings and lettering approved, measurement done, not ordered); photos and
  icons to order; containers loading, with their jobs, flagging any job whose permit is not applied yet.

### Technology (my calls)

- Postgres, run by Coolify on the company's server; the app reads `DATABASE_URL`.
- Drizzle ORM with migrations committed to the repo; migrations run when the container starts, before
  `web:start`.
- better-auth for email-and-password sign-in with database sessions and roles.
- Tests run against PGlite (Postgres in the test process), so `npm test` still passes inside the Docker build,
  which has no database. Local development uses the Homebrew Postgres 16 on the dev Mac.
- The database's job and container rows are read into the `Job` and `Container` shapes of
  `web/lib/crm/dashboard.ts`, so the dashboard rules and their tests stay as they are. The full record is wider
  than that shape; the dashboard reads only what it needs.
- `npm run db:seed` fills a local database with the 32 invented jobs from `web/lib/crm/sample.ts`, plus one test
  user per role. It refuses to run when `DATABASE_URL` points anywhere but this Mac.
- `npm run user:create -- --role owner <email>` makes the first owner on the server (run once from Coolify's
  terminal for the app container). It asks for the password; nothing is passed on the command line.
- The server needs three settings in Coolify: `DATABASE_URL` (Coolify's Postgres), `BETTER_AUTH_SECRET` (a long
  random value) and `BETTER_AUTH_URL` (`https://monu.aispona.com`). They stay on the server.
- The Dockerfile's start command runs the migrations, then `web:start`. The build itself needs no database:
  `npm test` uses PGlite.
- shadcn/ui for every control (`npx shadcn add` from the repo root, then check the `cn` import); light only;
  container queries, as on the other pages.

### Steps

Each step is reviewed by the owner before the next one starts.

1. Database, login and roles: every page and route behind login, the `/users` page, the first-owner command,
   and the Dockerfile change. The dashboard still shows the sample jobs, but the role comes from the account.
2. Jobs: the record, `/jobs`, `/jobs/new`, `/jobs/<id>`, `/containers`, payments, notes and history; stock
   jobs in the dashboard rules; the dashboards read the database; the seed fills it with the sample jobs.
3. Later, its own design: importing the real jobs from Monday.com and the spreadsheet.

### Going live

Coolify deploys whatever is on main. Step 1 is merged into main only after the owner has added Postgres in
Coolify, set the three settings above, and pointed any health check at `/api/health`; otherwise the site would
fail to start. Right after that deploy, the owner runs the first-owner command and creates the staff accounts.
From then on the site shows nothing without signing in.

## Testing

- Every page and API route refuses a request without a session (one test walks every route).
- For each role, the permission table holds for reads and writes (prices hidden from drafter, site and
  production; writes refused outside the role's tracks).
- Each dashboard list returns exactly the expected jobs from a fixed set of fixture jobs.
- Balance, overdue and days waiting are computed right at the edges (14 days, zero balance, cancelled jobs).
- Every change writes one history row with the right before and after values.
- A browser check signs in as each role and looks at its dashboard and a job page.

## Left to the builder

Table and column names, the exact layout of each page within shadcn/ui, how queries are written, the seed
data's exact contents, and pagination of long lists.

## Known risks

- The permission table and dashboard lists are my reading of the files; the owner's staff may work differently.
- Postgres on Coolify needs backups set up by the owner before real data arrives.
- If step 1 reaches main before Postgres and the settings exist in Coolify, the live site stops starting.
- If Coolify's health check asks for `/`, it gets a redirect to `/login` after step 1. The owner points the check
  at `/api/health` before that deploy.
- The meaning of "No. of Jobs" is a guess until the company says.
- Staff who use the site today lose access until the owner gives them an account.
