# Fuller dashboards for office, drafter, site and production

Date: 2026-12-03. Status: the owner picked "Fill the other roles" from a list of dashboard additions
(the others were owner charts, recent activity and the panel's stage wording, not chosen now). Sample
data, nothing saves.

## Intent

Only the owner's dashboard has headline numbers; the other four roles get lists only, and the drafter
and production two each. The owner wants every role's start page to look as full as the owner's.

## Goals

- **Office:** four numbers (enquiries to call back, signed this week, jobs waiting on families, payments
  to chase); a card of enquiries to call back, oldest first; a list of jobs signed in the last 7 days.
- **Drafter:** four numbers (drawings to make, layouts to make, with families, longest wait); a list of
  drawings and lettering layouts sent out and still waiting for the family.
- **Site:** four numbers (site visits to do, installations this week, ready to install, need footings);
  a two-week planner, Monday of this week to Sunday of next, showing installations and booked site
  visits day by day. The site-visit list says when each visit is booked, or that it isn't.
- **Production:** four numbers (ready to order, photos and icons to order, containers loading,
  containers on the water); a card of containers on the water with the date each is due; a card of
  stock running low.

## Non-goals

- Owner charts, recent activity, and the job panel's stage wording: not chosen this time.
- Booking or changing anything from the dashboard.

## Anti-goals

- Drafter, site and production still get no money: no prices in their numbers or notes, and the page
  still passes jobs through `dataFor`.
- A role's page receives only the extra lists its own dashboard shows (the owner, who can view as
  anyone, gets them all): enquiries for office, stock for production.

## Approach (my calls)

- Booked site visits are new on the job: `measurement.booked`, an optional date. The sample books about
  half of the measurements to do, in the next fortnight, never on a Sunday. The job page, the jobs list
  ("Site visit booked Fri 5 Dec") and the Designs page say so too, and the Designs figure "Site visits to
  book" counts only those not booked.
- A container is due about 35 days after it ships (China to Sydney); a due date already passed reads
  "any day". The owner's containers card shows the due date too.
- Stock is running low when two or fewer are left once the jobs' set-asides are taken out.
- Dashboard sections that hold containers become a list, so production can show both loading and on
  the water.
