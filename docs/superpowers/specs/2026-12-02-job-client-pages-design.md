# Job page, client page and new-job form, with sample data

Date: 2026-12-02. Status: the owner asked to "do more parts of this front end with dummies" and picked
three: the job page, the new job form and the client page (not the Library). Nothing saves.

## Intent

Every page in the menu shows sample data, but nothing opens. The owner wants to click through the CRM
before real records exist, the same way the sample pages let them judge the lists.

## Goals

- `/jobs/<id>`: one job in full. Where it is now, its tracks (drawings, lettering, photo, icon, site
  measurement, permit, order, container, installation), a timeline, notes, the client, the grave and
  the monument. The money card (price, paid, balance, payments) for the owner and office only.
- `/clients/<family>`: one family. Contact details, every job they have had, what they owe and the
  payments they made. Owner and office only, like `/clients`.
- `/jobs/new`: the form for signing up a job, optionally started from a sample enquiry. It checks what
  it can (a family name, a grave, a deposit no bigger than the price) and then says plainly that
  nothing was saved.
- Every job name in the app opens its job page; every family on Clients opens its client page; the
  dashboard's job panel gets a link to the full page; Jobs gets a "New job" button for those who may
  create jobs.

## Non-goals

- Saving, editing tracks, writing notes, recording payments: CRM step 2, on the database.
- The Library page (the owner left it out this time).

## Anti-goals

- No money reaches drafter, site or production: pages pass jobs through `dataFor(role, …)`, the
  money card is drawn only for money roles, and no invented note mentions money.
- No real names: the invented extras use the same invented families; staff appear by role
  ("Office", "Drafter"), not by name, so no invented person is mistaken for real staff.

## Approach (my calls)

- The extras a real job record will have and the sample lacks (who the grave is for, the date of
  death, the stone and pieces, notes) come from `web/lib/crm/sample-detail.ts`, worked out from each
  job's own id and dates, so they are the same on every load and agree with the job's tracks. A job
  that Stock sets a slab, blank or base aside for uses that stone.
- The timeline lists the date each track last changed, newest first. The sample keeps only the latest
  change per track, so it is not yet the full history the CRM design describes.
- A family's address is `/clients/<family name in lower case>`: each family name is one family.
- Creating a job is a new use, `new-job`, for the owner and the office (the CRM design's "Create
  jobs" row). Seeing a job stays open to every role, as `/jobs` is.
