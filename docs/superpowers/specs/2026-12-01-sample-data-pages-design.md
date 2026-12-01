# Sample data on every page

Date: 2026-12-01. Status: approved by the owner ("populate all pages with a lot of dummy data except
this drafter"; the Editor stays as it is; "Go ahead" on the plan below).

## Intent

The 11 placeholder pages (Jobs, Clients, Installations, Designs, Payments, Permits, Cemeteries,
Containers, Stock, Suppliers, Reports) only say what they will hold. The owner wants to see them
full, so the CRM can be judged as a whole before real records exist. This is a look, not a
database: read-only tables of invented data, no saving, no editing.

## Goals

- Each of the 11 pages shows a lot of made-up data in tables, with a "Sample data" badge as on the
  dashboard.
- One shared set of invented jobs feeds every page and the dashboard, so the numbers agree from
  page to page (about 95 jobs: the dashboard's 32 plus about 60 more, most of them finished jobs
  from the last two years so Reports and Payments have history).
- Drafter, site and production still never see prices or payments, on screen or in what a page
  passes on: every page takes its jobs through `dataFor(role, data)`.

## Non-goals

- The Editor ("Monument preview") is left as it is.
- No database tables, no forms, no clicking through to a job.
- Roles and the menu don't change.

## Anti-goals

- No real client, family or cemetery-office details. Every name is invented; the three real past
  jobs in `spec/jobs` (Bouzounis, Tzifas, Sourlango) are never used. Emails use `example.com`.
- No made-up contacts for real cemeteries: the Cemeteries page shows sections, rule books and jobs,
  not phone numbers.
- No prices on Stock or Suppliers: production sees those pages.

## Approaches

1. One shared sample (chosen): grow `sampleData(today)` and add small sample lists for enquiries,
   stock and suppliers. Pure functions in one file turn the sample into each page's rows; each page
   is a server component drawing tables. Cheap, consistent, testable.
2. A sample file per page: quicker per page, but numbers would disagree (a job paid on Payments
   but owing on Jobs), which defeats judging the CRM as a whole.
3. Seed the database with sample jobs: real tables first, which is the CRM's next step, not a
   dummy pass.

## Decided

- Sample data: `web/lib/crm/sample.ts` keeps its 32 written jobs and adds generated ones from
  invented name lists with a fixed seed, so every load shows the same data. Containers 18 to 31.
- Page logic: `web/lib/crm/pages.ts`, one function per page, from `CrmData` and today's date.
- Pages: `web/app/<page>/page.tsx` calls `requirePage("<page>")` first, then passes
  `dataFor(role, sampleData(today))` to `web/app/<page>/<page>-view.tsx`. Money columns only when
  `seesMoney(role)`.
- Designs: the owner's six steps stay as the page's frame; jobs sit at a step worked out from their
  drawings, measurement and lettering; step 1 lists sample enquiries (no contract yet).
- The placeholder view and its text go; the six design steps move to `web/lib/crm/design-steps.ts`.
- Dates in Sydney time, as on the dashboard (`todayInSydney`, moved to `web/lib/crm/today.ts`).

## Left to the builder

- The columns, groupings and summary figures on each page, in the spirit of the placeholder text
  each page had.
- How the generated jobs are spread over stages and dates, as long as every page's main table has
  rows and the dashboard's lists all still have something to show.
