# Real records: what step 1 leaves for the next steps

Date: 2026-12-26. From the task reviews and the final review of branch `real-records` (9b509b2..846c954).
Each line names the step that must deal with it.

## Before the merge is trusted (at deploy)

- `next build` and a browser check were never run locally (the dev Mac had under 1 GB of disk free). Watch the
  Coolify deploy log for "migrations applied", then open one page per role. Keep the rollback ready.

## Step 2 (the job page), before any writer ships

- `npm run db:demo -- --clear` removes every record with one typed word. Once staff can write, it must refuse
  when history holds rows not signed "Practice record", or be removed from the live image.
- Migration 0002, first thing: a check tying `payment.voided_at` to `void_reason`; a lost lead needs a reason;
  a proposal is accepted exactly when it has a job; the `making_*` columns agree with the status; an index on
  `history (record_type, record_id)`; indexes on the foreign keys the first per-record query uses.
- A test with two clients under one surname (lists, search).
- Notes are free text: decide what stops a note carrying money to drafter, site and production.
- Owner decision before the import: every role receives each client's phone and email in list pages today.

## Step 3 (new job and money)

- `/jobs/new` takes its cemetery list from existing jobs, so it is empty on a new database. Take it from
  `rules/cemetery-rules.json` or a table.

## Step 4 (leads and proposals)

- Appointment times sort as text: store them padded ("09:00").
- The dashboard and `/jobs/new` hand leads to the view without `enquiriesFor` (correct today: owner and office only).

## Step 5 (the factory and containers)

- A container with no loading day gets no plan: its lines, confirmed day and changes vanish from the board
  (`ContainerPlan.loads` is required).
- A factory id in `job.making_asked` that no longer exists makes `loadCrm` throw for every page.

## Whenever it starts to matter

- The search route and `/containers/[number]` load every job per request; return early on an empty query.
- The fill's refusal looks at jobs only; a database with leads but no jobs fails with a raw error (rolled back).
- Leftover "sample" wording: a comment in `web/lib/crm/records.ts`, a test name in `tests/job-routes.test.ts`,
  the file name `tests/sample-pages.test.ts`, the file name `web/app/sample-shell.tsx`.
