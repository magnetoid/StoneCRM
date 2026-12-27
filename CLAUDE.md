# StoneRM: rules for the coding agent

## Units
- All dimensions are millimetres.
- In SketchUp Ruby, write lengths as 1000.mm. Never pass a bare number as a length.

## Source of truth
- The spec JSON is the only source of dimensions.
- The builder and the preview read the spec. They never invent or adjust a dimension.

## Parts
- Standard parts are built by code from spec parameters.
- Crosses, columns, carvings and lettering are library files that the builder places.
  Never generate them.

## Schema
- A schema change bumps schema_version and updates every file in spec/reference
  in the same commit.

## Tests
- A session is done when the test suite passes and both reference jobs validate.
- Builder work is done when every part's bounding box matches the spec within 1 mm.

## Scope
- Do one session's task at a time. Do not start the next session's work.
- Commit after each passing session.

## Project notes (added after session 1)
- Commands: `npm test` runs the suite; `npm run validate -- <spec.json>...` checks specs;
  `npm run typecheck` runs tsc.
- Axes: x side to side, y back (head end) to front (foot end), z up. Sizes are w (x), d (y), h (z).
- Placement: each part stands `on` "ground" or an earlier part. `spec/layout.ts` is the
  placement rule. The SketchUp builder and the web preview must place parts exactly as it does.
- `to_confirm` in a spec lists readings the drafter has not checked yet. Keep it up to date
  when a value changes.
- Cemetery rules live in `rules/cemetery-rules.json` as data; `spec/rules.ts` applies them.
  The general rules always run. Section rules run for the cemetery and section given to the
  validator, or else the spec's `job.cemetery` and `job.section` (ids from the rules file).
  Height rules measure to the apex, cross included, as both rule books say.
- The original drawing sets are outside the repo, in ~/Downloads/DESIGNS on the dev Mac.

## Project notes (added after session 5)
- `npm run spec-from-brief` turns a brief (and optional picture) into a spec with one Claude
  request. The model's instructions are in `scripts/spec-prompt.md`.
- A spec drafted from a brief records the source of every number under `parts`: `given`
  (path and the brief's exact words) or `assumed` (path, value and a reference job's same
  field, or `computed_from` other traced numbers). `spec/provenance.ts` checks this.
  The envelope needs no source.
- The schema sent to the model is derived from `spec/monument.schema.json` by
  `spec/output-schema.ts`. Do not keep a second copy by hand.
- `npm run test:briefs` calls Claude for the five briefs in `tests/briefs`. It is opt-in
  (`RUN_BRIEFS=1`) and not part of `npm test`.

## Project notes (added after session 6)
- `npm run web` runs the preview page (Next.js 16, web/) on port 3007. It imports spec/ directly:
  the 3D view places parts with `computeLayout`, and the checks call `validateSpec` in the browser.
- The form edits only the envelope and part sizes (`web/lib/edit.ts`). Editing a number drops its
  `given` or `assumed` record, because that record no longer says where the number came from.
- `tests/web.test.ts` checks that every drawn box matches spec/layout.ts within 1 mm. The SketchUp
  builder must pass the same check.
- Build writes to `queue/` (see README, "Build queue"). The watcher that calls `build_from_spec`
  belongs to the builder sessions.
- Type checking: `npm run typecheck` runs tsc on the root project and on web/.

## Project notes (added with the past jobs)
- `spec/jobs/` holds Bouzounis, Tzifas and Sourlango, read from their drawing sets for the
  kit's test protocol (section 7). A schema change updates these files too, in the same commit.
- Values scaled from a sheet with no figure are listed in the job's `to_confirm`. They are
  readings, not dimensions the builder may correct.

## Project notes (added with step 1, shadcn/ui)
- The web UI uses shadcn/ui in the Maia style (`base-maia`, as on ui.shadcn.com), Tailwind CSS 4,
  shadcn's neutral theme and Geist (design: `docs/superpowers/specs/2026-12-01-shadcn-maia-look-design.md`).
  Corners are a notch under stock Maia at the owner's request: `--radius` 0.5rem, controls 12 px, not pills.
  Add components with `npx shadcn add <name>` from the repo root; they land in `web/components/ui`.
  The CLI writes `from "cn"` and adds the `cn` package: change the import to `@/lib/utils` and
  `npm uninstall cn` (`tests/ui-kit.test.ts` checks).
- Do not hand-style buttons, inputs or selects. `web/app/globals.css` holds the theme and the
  page's own structure only (layout, the 3D view's card, title block). The page is light only.
- The design for the coming steps is `docs/superpowers/specs/2026-11-30-janus-in-app-design.md`.

## Project notes (added with step 2, menu and chat)
- Every page sits in the root layout beside the app menu (shadcn `sidebar`, `web/app/app-menu.tsx`).
  Add a page to `MENU_ITEMS` in `web/lib/menu.ts` only once it exists; `tests/menu.test.ts` checks.
  The menu has five groups: Work, Design, Office, Production, Team.
- The business pages (Jobs, Clients, Installations, Designs, Payments, Permits, Cemeteries, Containers,
  Stock, Suppliers, Reports) draw read-only tables of the database's records (rows worked out in
  `web/lib/crm/pages.ts`), like the dashboard. Each page passes jobs through
  `dataFor(role, …)`; `tests/sample-pages.test.ts` checks no money reaches drafter, site or production.
  Stock and Suppliers carry no prices. Practice phone numbers are the ones ACMA keeps for fiction
  ((02) or (03) 5550 xxxx), and each family name is one family (`tests/sample-data.test.ts`).
  The Editor is not part of this.
- Every job name opens `/jobs/<id>`, every family on Clients opens `/clients/<client id>`
  (rows in `web/lib/crm/job-page.ts`), and `/jobs/new` is a form that checks and saves nothing (use
  `new-job`: owner and office). Who the grave is for, the stone, pieces and notes come from `loadJobDetail`;
  the practice records' values are made up in `scripts/demo/sample-detail.ts`. Notes never mention money; staff
  appear by role, not by name (`tests/job-page.test.ts`, `tests/job-routes.test.ts`).
- The menu's inset is a size container: page layouts use container queries (`@container`, `@max-[…]:`),
  not media queries, so they measure the space beside the menu.
- `/api/janus/chat` passes chat messages to the app's own Janus (`JANUS_URL`, default port 8643) with
  `JANUS_API_KEY`. The key and address stay on the server; pages only learn whether a key is set.
  Never point anything at the owner's personal Janus on port 8642.
- Test against `tests/stand-in-janus.ts`, never a real Janus.

## Project notes (added with the dashboards)
- `/dashboard` shows each role's start page: Owner, Office, Drafter, Site and installation,
  Production and ordering. The rules are in `web/lib/crm/dashboard.ts`. The role comes from the
  signed-in account; only the owner can switch with "Viewing as". The records come from the database.
- Every role's dashboard has four headline numbers. The office's also shows enquiries, the site's a
  two-week planner (installations and booked site visits, `measurement.booked`), production's
  containers at sea with a due date and low stock. The page passes enquiries only to owner and office,
  and stock only to owner and production (`tests/dashboard-page.test.ts`).
- The practice records in `scripts/demo/` are invented. Never copy real clients from the company's
  files into the repo, tests, seeds or practice records, even now that the site needs a sign-in.
- Drafter, site and production never see prices or payments, on screen or in what the page sends: pages
  pass jobs through `dataFor(role, data)` (`tests/crm-dashboard.test.ts`, `tests/dashboard-page.test.ts`).

## Project notes (added with loading, motion and colour)
- Every page folder beside the menu has a `loading.tsx` that renders `PageSkeleton` (`web/app/page-skeleton.tsx`);
  the editor and sign-in don't. `tests/loading.test.ts` checks a new page isn't missing one.
- Headline figures go through `FigureCard` in `web/app/sample-shell.tsx`: an icon by label (`web/app/figure-icons.ts`;
  add one for a new label), the value counting up (`CountUp`, `web/lib/count.ts`) and an optional `tone`.
- Colour only where it says something: `Tone` in `web/lib/crm/dashboard.ts`, `stageTone` in `pages.ts`, `ToneBadge`
  and the icon chips in `web/app/tone.tsx`. Amber is `--warn`, next to the checks' `--ok` and redline colours.
- A row that opens a job or client is a `ClickableRow` (`web/app/clickable-row.tsx`); its name stays a link.
- Motion: one entrance per page (figures settle in, then count), plus motion that answers a click. `globals.css`
  stops animations for reduced motion. Design: `docs/superpowers/specs/2026-12-03-ui-motion-design.md`.

## Project notes (added with CRM step 1, logins)
- Every page, route handler and server action calls `requirePage(use)` or `allow(use)` from
  `web/lib/auth/guard.ts` before anything else. `tests/guarded.test.ts` walks `web/` and fails on any
  exported function that doesn't; its short public list (sign-in, sign-out, sign-in API, health) is the
  only exception. Server actions live in their own `"use server"` files, never inline in a function.
- Who may use what is the table in `web/lib/auth/roles.ts`, from the CRM design. Change it there, with
  `tests/roles.test.ts`.
- Nothing may connect to the database or read `BETTER_AUTH_SECRET` when a module is imported: the Docker
  build runs `npm test` and `next build` with neither. Use `getDb()` and `getAuth()`.
- Tests use PGlite (`tests/helpers/test-db.ts`), never the Mac's Postgres or the server's.
- A schema change: edit `web/lib/db/crm-schema.ts` (or `auth-schema.ts`), run `npm run db:generate`, commit the new migration.
- `npm run db:seed` makes invented `@monument.test` accounts on this Mac only, and fills in the practice
  records when there are no jobs. No real staff or client data in seeds, tests or practice records.

## Project notes (added with the Phase 1 line)
- The client's Phase 1 line runs lead → appointment → proposal → design → manufacturer → container →
  customs → warehouse → install (design: `docs/superpowers/specs/2026-12-04-phase1-line-design.md`).
  A job's or lead's stage is worked out in `web/lib/crm/line.ts` from what it already tracks, never
  stored. The dashboard's strip (owner and office only) and the `/jobs?stage=` filter both use it.
- Leads are `Enquiry` records with a `standing` (new, called, appointment, proposal); a family is counted
  once, at the furthest stage it has reached. `enquiriesFor(role, …)` removes proposal amounts for
  roles without money, as `dataFor` does for jobs. A page that shows leads passes them through it, or
  gives them only to owner and office (the dashboard, `/jobs/new`).
- `job.making` is the factory record: tender, accepted or working (with an optional attention note).
  Manufacturing shows no prices.
- A container's `customs` status sits between shipped and arrived. A customs container's jobs are not
  in the warehouse and not ready to install.
- Views only so far: leads, proposals and the factories have tables, but no saving or routes of their own.
- The owner's and office's dashboards open with the client's strip (`glance` in `dashboard.ts`): the sales
  funnel (leads, appointments, accepted over 30 days; proposals out now), then production now
  and installs this week. Website visits have no source yet, so the strip doesn't show them.
- Each role's dashboard has two charts (`web/lib/crm/dashboard-charts.ts`, drawn by `web/app/charts.tsx` in
  plain HTML): one series each, in the theme's chart grey, columns for months and bars for parts of a whole.
  Only owner and office get a money chart (`tests/dashboard-charts.test.ts`).

## Project notes (added with container management)
- `/containers` is the client's container manager, laid out as their mockup: the board (Planning, Confirmed with factory,
  At sea, With customs, In warehouse), the jobs waiting, and under them the container in `?container=<number>` (the next
  to load when none is asked for). Choosing a card only changes the search, so the board stays put; `/containers/<number>`
  forwards there (designs: `docs/superpowers/specs/2026-12-05-container-management-design.md`,
  `docs/superpowers/specs/2026-12-06-container-manager-design.md`).
  The rules are in `web/lib/crm/containers.ts`; each container's plan (factory, loading day, crates and weights,
  China's confirmed figures, the changes with the factory) is read by `loadContainerPlans`; the practice
  records' plans are made up in `scripts/demo/sample-containers.ts`.
- A container's plan sits beside `Container`, not in it: the line, dashboards and charts read `Container` unchanged.
  The board's column must agree with the line and `containersPage` (`tests/containers.test.ts`).
- Planned vs confirmed: every figure China changed has an update from the factory naming the job's order code, and
  none without. The factory knows jobs by order code only: changes never name a family.
- Read-only: requests and replies are only read from the database. No buttons that look like they send.
- Each job in a load plan has a colour (`--series-1` to `--series-8`, the dataviz reference palette in its order;
  `web/app/containers/series.ts`), the same as the square beside it in the jobs table. They say which job only:
  nothing else uses them, and they never stand for good, warn or bad.
- The practice records put at most seven jobs in a container and none over the 24,000 kg limit (`tests/containers.test.ts`).

## Project notes (added with find and fit)
- Search: Jobs and Clients carry it in the address (`?q=`, cleaned by `cleanQuery`), and the server narrows the rows
  (`jobsPage`, `clientsPage`, matching in `web/lib/crm/match.ts`). The box is `SearchBox` (`web/app/search-box.tsx`);
  give a new list its own `?q=` the same way, not a filter in the browser.
- The menu's Search row (Cmd+K, `web/app/jump-to.tsx`) asks `/api/search`; `jumpTo` in `web/lib/crm/search.ts` decides
  what a role may find: jobs for everyone, families and containers only with those pages, pages from the role's menu.
  No money in results (`tests/search.test.ts`).
- Tables must fit beside the open menu on a 1440 px screen (1,184 px) without scrolling sideways: put a second
  fact under the first (`JobName`, `PlaceLines`) instead of adding a column. Under 640 px Jobs and Clients draw
  `RowCards` instead of the table.
- The menu's groups fold (`groupOpen`, `DEFAULT_FOLDED` in `web/lib/menu.ts`); the group holding the current page is
  always open. A new group must still fit a laptop (`tests/find-and-fit.test.ts`).
- `web/app/not-found.tsx` and `error.tsx` draw beside the menu. The signed-out layout keeps the menu's provider,
  because a browser with an expired sign-in reaches a page's loading outline before it is sent to sign in.
- Design: `docs/superpowers/specs/2026-12-06-find-and-fit-design.md`.

## Project notes (added with dashboard at a glance)
- The dashboard's order for every role: the client's strip, the four figures, the site's planner, the lists of
  work, containers, then the charts last. The nine-stage line card is gone: the strip shows the same counts.
- A headline figure may carry `opens`: `#<list id>` on the same dashboard (also `#enquiries`, `#stock`,
  a container block's id) or a page from that role's menu. `tests/dashboard-glance.test.ts` checks both.
- A dashboard list shows five rows and "Show all N" (`topRows`, `isCut` in `dashboard.ts`); a list with nothing
  waiting has no card, only its sentence in the "Nothing waiting" line (`quietLists`).
- Design: `docs/superpowers/specs/2026-12-07-dashboard-glance-design.md`.

## Project notes (added with look and feel)
- Pages lie on `--ground` (a faint warm grey, also the menu's); cards, the header and the editor's panels are
  white. The grey fills (`--muted`, `--secondary`, `--accent`) are a step darker than the ground so they show
  on both. `tests/look-and-feel.test.ts` checks grey text still passes 4.5:1 on the ground.
- Every page beside the menu draws its header with `PageHeader` (`web/app/page-header.tsx`); it stays at the top
  as the page scrolls, so a target a link scrolls to needs `scroll-mt-20`. The editor keeps its own header.
- The mark is `BrandMark` (`web/app/brand-mark.tsx`): in the menu, alone when folded, and on the sign-in.
- Design: `docs/superpowers/specs/2026-12-07-look-and-feel-design.md`.

## Project notes (added with real records, step 1)
- The CRM's records are in Postgres (`web/lib/db/crm-schema.ts`). Pages and the search route read them
  through the loaders in `web/lib/crm/load.ts` (`loadCrm`, `loadLeads`, `loadContainerPlans`, `loadStock`,
  `loadSuppliers`, `loadJobDetail`), then pass jobs through `dataFor` and leads through `enquiriesFor`.
  Loaders work nothing out: a stage, balance or count is the rules' work, never stored.
- The ids people read and addresses carry are a letter and the record's running number (`web/lib/crm/ids.ts`):
  `J-0001` job, `C-` client, `L-` lead, `S-` stock item, `F-` factory or other supplier.
- The invented sample lives in `scripts/demo/`, and no file under `web/` imports it
  (`tests/no-sample-in-app.test.ts`). `scripts/demo/fill.ts` writes it into the tables (`fillDemo`) and
  clears them (`clearDemo`). A new table joins `clearDemo`'s list.
- `npm run db:demo` fills a database that has no jobs; `-- --clear` removes every record and all history
  and keeps the accounts. A deployed app is empty until someone runs `db:demo` there once; later deploys
  keep the records.
- Pages no longer say their records are a sample. Nothing saves yet; saving comes in the next steps
  (design: `docs/superpowers/specs/2026-12-26-real-records-design.md`).

## Project notes (added with sign-in links)
- The sign-in page also sends a link by email (better-auth's magic-link plugin in `web/lib/auth/auth.ts`,
  action `sendLink` in `web/app/login/actions.ts`). `createAuth` sends a link only to an account that exists
  and is not turned off; the action answers the same for every email and limits links per email (`linkLimit`).
- Mail is `web/lib/mail.ts` (nodemailer, the `SMTP_*` settings). It reads the settings when a message is
  sent, never at import. Without all of them the page shows passwords only (`mailIsSet`).
- Tests never send mail: `createAuth` takes `sendLink`, and `tests/email-link.test.ts` collects the links.

## Project notes (added with the person's menu and Settings)
- The signed-in person's menu is `UserMenu` (`web/app/user-menu.tsx`), drawn once by the root layout, fixed at
  the top right over the page's header. `PageHeader` and the editor's header leave room for it (`pr-17`); a new
  header of its own must too. The left menu no longer has the name or Sign out.
- `/settings` (use `settings`, every role) is each person's own name and password (`web/app/settings/actions.ts`).
  It is reached from the person's menu, not `MENU_ITEMS`. What only the owner may see there is gated by `can`.

## Project notes (added with account mail and the log)
- Every message the app sends is built in `web/lib/mail.ts` (`signInMessage`, `resetMessage`, `welcomeMessage`,
  `passwordChangedMessage`) and sent with `sendIfSet`, which never throws. `createAuth` takes `sendMail` and
  `log`, so tests collect messages and events instead of sending (`tests/account-mail.test.ts`).
- `/reset-password` is public like `/login` (the gate, `tests/guarded.test.ts`, `tests/loading.test.ts`).
  No message ever carries a password.
- Account events go through `logEvent` (`web/lib/log.ts`), which keeps only email, by, role and reason.
  Add a field there deliberately; never log a password, link or token.
