# Phase 1 line: the client's nine stages in the sample app

Date: 2026-12-04. Status: the client sent a "Phase 1" list; the owner asked to fit it into the sample app
("can we somehow merge this on dummy dashboard?") and picked "whole line first" over "containers first".
Nothing saves; everything is invented sample data, as on the other pages. Approved by the owner on 2026-12-04.

## Intent

The client describes a job's whole life as one line of nine stages:

1. **Leads**: marketing visits, leads into the system ("this is the ability to feed into CRM. Will discuss
   management").
2. **Appointments**.
3. **Proposals**: contracts pending, accepted.
4. **In design**.
5. **With manufacturer**: tenders out, accepted, working, each working job flagged "attention" or "tracking
   fine".
6. **Container management**: capture updates from China; per job, what China "confirmed" vs "planned"; the
   Australian side requests changes rather than editing. Their mockup:
   https://claude.ai/artifact/NwVgNoE7P7qF55m1ccBSba
7. **With customs**.
8. **In warehouse**.
9. **Installs**.

The owner wants the client to click through all of it in StoneCRM and react, before real records exist.
Container management in depth (the mockup) is the next step, not this one.

## What exists (main, 43b521d)

- In design: `/designs` (six design steps) and the drafter's dashboard.
- Installs: `/installations` and the site planner.
- Leads, partly: ten sample enquiries (`sampleEnquiries`), shown as the office's "Enquiries to call back"
  and as step 1 on `/designs`. No source, no appointments.
- Proposals, partly: design step 3 "Contract signed". No proposal, amount or pending/accepted state.
- With manufacturer, partly: "Ready to order", an order code once ordered, two Chinese factories on
  `/suppliers`. Every ordered job is already in a container; nothing is "at the factory".
- Containers: `/containers` with loading, shipped, arrived. No customs, and "arrived" is not called the
  warehouse.
- Jobs carry Monday's four groups (`STAGES`: active, installed and chasing payment, completed, cancelled)
  plus their tracks. `jobStep` already works out "where the job is now" from the tracks.

## Goals

- **The line.** A function gives each open job its stage among the six job stages (In design to Installs),
  worked out from its tracks the way `jobStep` is. Leads, Appointments and Proposals are counted from the
  new lead samples, each family once (see "Counting the first three stages"). Completed and cancelled jobs
  sit outside the line.
- **The line on the dashboard.** The owner's and the office's dashboards show the nine stages in order, each
  with its count, each a link to the page for that stage (Leads, Leads' appointments, Proposals, Designs,
  Manufacturing, Containers for the three container stages, Installations). For the owner it replaces the
  four Monday counts.
- **The line on Jobs.** `/jobs` can be narrowed to one of the six job stages, or Completed, or Cancelled,
  with a count on each, replacing the four Monday counts there.
- **`/leads`** (new, owner and office): every lead with its source (marketing visit, referral, website,
  walk-in, funeral director), contact, how long since it came in, a note and where it stands (new, called,
  appointment booked, proposal sent). An Appointments section lists the next 14 days by day: who, what
  (yard visit, home visit, concept review), when.
- **`/proposals`** (new, owner and office): Pending (family, what is proposed, amount, sent, days waiting)
  and Accepted (jobs signed in the last 30 days, each opening its job page).
- **`/manufacturing`** (new, owner, office and production): three sections, Tenders out (job, factories
  asked, sent, replies in), Accepted (job, factory, accepted on, start) and Working (job, factory, ready at
  the factory by, and the flag: "Needs attention" with a short reason, or "Tracking fine"). No prices.
- **Containers:** a new status, customs, between shipped and arrived; arrived reads "In warehouse" on
  screen. Customs counts as on the way, not arrived: its jobs are not ready to install.
- Each new page has four headline figures, a `loading.tsx`, an icon for each figure label, and rows that
  open their job where there is a job, like the other pages.

## Non-goals

- Container management in depth: the board by stage, load plan, weights, planned vs confirmed, change
  requests and the factory's replies. That is the next step, from the client's mockup.
- Any login or page for the factory.
- How leads feed in automatically (web form, ads, marketing visits): the client wants to discuss it first.
- Factory prices and tender amounts; declined proposals and lost leads.
- Saving anything, or real records (CRM step 2, on the database).

## Anti-goals

- No money reaches drafter, site or production: proposal amounts go only to owner and office, through
  `dataFor` or by not passing them at all; `/manufacturing` carries no prices.
- No real names: new lead and proposal families are invented, each family name is one family
  (`tests/sample-data.test.ts`), phones are the ACMA fiction numbers.
- The nine stages do not replace the tracks or Monday's four groups in the data; they are worked out from them.

## Approaches

- **Whole line first (picked):** thin sample pages for every missing stage plus the line on dashboard and
  Jobs. The client sees all of Phase 1 at once and reacts; each page is a table like the others.
- **Containers first:** build the client's container mockup in depth now. The piece they care most about,
  but the rest of the line would stay missing. It comes next instead.
- For the stage itself: **work it out from the tracks (picked)** rather than store a ninth-stage field on
  each job. A stored stage could disagree with the tracks; working it out keeps one truth, as `jobStep` does.

## Design (my calls, for the owner to correct)

- **Stage rules** for an open job, first match wins: Installs if the installation is booked or done (and the
  job not completed); In warehouse if its container has arrived; With customs if its container is in
  customs; In a container if its container is loading or shipped; With manufacturer if it is out to tender,
  accepted or being made (`job.making`), or ordered and not yet in a container; otherwise In design. A job
  signed off but not yet sent to the factories (what `jobStep` and production call "Ready to order") is still
  In design, at the Designs page's last step. (Changed after the branch review: counting it as With
  manufacturer put the same job under "Ready to order" and "Tenders out" at once.)
  Stock jobs, if the sample ever has them, skip manufacturer and container and go to In warehouse.
- **Counting the first three stages** (raised by the design review): each family is counted once, at the
  furthest point it has reached, so the line adds up like the job stages do. One lead record carries its
  standing plus an optional appointment and an optional proposal: Leads = new or called; Appointments =
  an appointment booked (any of the 14 days the page lists); Proposals = proposal sent, still pending.
  An accepted proposal is a signed job, so on the line it counts in its job stage (In design at first);
  `/proposals` still lists it under Accepted. The pending proposals are those leads' proposals.
- **Words:** "lead" replaces "enquiry" on screen (the client's word): the office's list becomes "Leads to
  call back" and design step 1 counts "New leads". The data keeps its shape, extended.
- **Menu:** Work gets Leads and Proposals after Dashboard, in line order (Dashboard, Leads, Proposals, Jobs,
  Clients, Installations); Production gets Manufacturing before Containers. New uses in `roles.ts`:
  `leads` and `proposals` (owner, office), `manufacturing` (owner, office, production).
- **"Marketing visits"** is read as one lead source among others, counted on `/leads`, until the client
  explains it.
- **Installs** holds jobs booked for installation and jobs installed but not yet completed (for the owner and
  office the latter are the ones chasing payment).
- **Sample data:** about 14 leads (the ten enquiries plus a few, each with a source and a standing), about
  six appointments over the next two weeks, about six pending proposals. The five ready-to-order jobs
  become tenders out to the two Chinese factories on `/suppliers`; add a handful of jobs that are accepted
  or being made (some tracking fine, one or two needing attention); put one recent container in customs.
  Dashboard numbers will move; update the pinned tests to the new sample rather than bending the sample.
- **Headline figures:** Leads: new this week, appointments in the next 7 days, from marketing visits,
  longest waiting for a call. Proposals: pending, pending value, accepted this month, longest waiting.
  Manufacturing: tenders out, accepted, working, needs attention (red when above zero).

## Left to the builder

Exact columns and wording beyond the above, which invented families and dates, the icon for each new
figure, and where the line sits on the dashboard page.

## Testing

- The stage function: every open job lands in exactly one of the six stages; completed and cancelled in
  none; the rules above, one case each, including customs not counting as ready to install.
- Menu, roles, loading and guarded tests cover the three new pages; the money test proves no proposal
  amount reaches drafter, site or production, and that `/manufacturing` sends no prices.
- Every page checked in the browser for each role that can open it.
