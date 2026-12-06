# Container management: the client's mockup in the sample app

Date: 2026-12-05. Status: approved by the owner ("Yes, read-only").

> Superseded in part by `2026-12-06-container-manager-design.md`: each container is now a section under the
> board on `/containers` (`?container=<number>`), and `/containers/<number>` forwards there. Kerbed monuments in
> the sample now weigh 3,200–4,850 kg. Sample data and views only: nothing
saves, no buttons that pretend to send, no factory login.

## Intent

The client's Phase 1 list names container management as the piece that matters most: "capture updates
from China", fields for what China "confirmed" vs "planned" for each job in a container, and the
Australian stonemason requesting changes rather than editing. Their mockup
(https://claude.ai/artifact/NwVgNoE7P7qF55m1ccBSba) shows a board by stage, a page per container with a
load plan against a weight limit, the jobs in it, the jobs waiting for a container, and the changes sent to
the factory with its replies. The owner wants the client to see it inside StoneCRM, with the same sample
jobs as the rest of the app, and react.

## What exists (main, ef99ba5)

- `Container = { number, status: loading | shipped | customs | arrived, since }`; a job's `container` is
  the number it travels in. Sample containers 18 to 31: 27 arrived (in the warehouse), 28 customs,
  29 shipped, 30 and 31 loading.
- Jobs being made carry `making` (accepted or working, with the factory and a ready date); they are the
  jobs waiting for a container. Two factories: Eastern Granite Works (Xiamen) and Coastal Stone Factory
  (Shuitou).
- `/containers` is a table with figures (Loading, On the water, With customs, In warehouse). Owner,
  office and production may open it. `sampleDetail` works out each job's pieces.

## Goals

1. **The board** at the top of `/containers`: five columns, Planning, Confirmed with factory, At sea,
   With customs, In warehouse. A card per container: number, factory, its date (loads, arrives, arrived),
   jobs, weight and how full against the limit, and a badge where something needs saying (confirmed, a
   change waiting on the factory, late). Below it, the jobs waiting for a container (factory, ready date).
   The existing table stays below as the full history.
2. **A page per container**, `/containers/<number>`: headline figures (stage, loading date, days to
   loading, jobs, crates, weight), a line saying what the stage means, the load plan, the jobs table, the
   jobs that could join it (planning and confirmed only), and the changes with the factory.
3. **Planned vs confirmed** per job: crates, weight and the ready date, as we planned them and as China
   confirmed them. Where they differ, both show and the cell is amber ("7, planned 6").
4. **Changes with the factory**, newest first: our requests (loading plan, loading date, add or remove a
   job) with the factory's reply and its standing (waiting, accepted, declined), and updates China sends
   on its own (a weight after crating, a ready date moving).

## Non-goals

- Saving anything, sending anything, or any button that looks like it does.
- A factory login or portal; the factory's replies are written into the sample.
- Stock in containers, shipping costs, factory prices.
- Changing which jobs are in which container, or the line's stage rules.

## Anti-goals

- No money: nothing on these pages carries a price; the page still passes jobs through `dataFor`.
- No real names; every family stays one family; the sample factories are the two on Suppliers.
- The stage on the board must agree with the line: Planning and Confirmed are both the line's
  "In a container" (status loading), At sea is shipped, With customs is customs, In warehouse is arrived
  with a job not yet installed.

## Approaches

- **Read-only sample (picked by the owner):** the requests and replies are written into the sample; no
  buttons. Fits the other sample pages and can't be mistaken for saving.
- **Clickable like the mockup:** buttons change the page until reload. Rejected: it could make the client
  think it saved, and the mockup already lets them play.
- For the data: **a separate container plan beside each container (picked)** rather than new fields on
  `Container` or on jobs. The line, dashboards and charts read `Container` and stay as they are.

## Design (my calls, for the owner to correct)

- `web/lib/crm/containers.ts` holds the rules: the weight limit (24,000 kg per 20 ft container, the
  mockup's figure), the board column of a container, totals, how full, days to loading, which waiting jobs
  could join, and the differences between planned and confirmed.
- `web/lib/crm/sample-containers.ts` invents each container's plan from the sample jobs: its factory,
  loading date, when the factory confirmed, each job's product, crates, weight and ready date, China's
  confirmed figures, and the changes thread. Products and weights come from the job's own pieces
  (`sampleDetail`): a lawn headstone and base is about 1,100 kg in 2 crates; a monument with kerbing and
  ledger about 4,000 to 5,000 kg in 6 or 7 crates.
- Weight shown is China's confirmed figure where there is one, else ours.
- A container is late at sea when the day it is due (shipped plus 35 days, as the dashboard counts)
  has passed. Loading is late when the loading date has passed and it is still loading.
- The load plan is one bar, a block per job sized by weight, in the theme's chart greys (colour only for
  what it says), free space dashed, with 0, half and the limit marked.
- Stage of each job on its container page: Planned (planning), Confirmed (confirmed), On board (at sea,
  customs), In warehouse or Installed (arrived).
- The sample containers carry only the sample jobs, so they look emptier than real ones (one to five jobs).
- A job's page links its container to `/containers/<number>` for roles that may open Containers.

## Left to the builder

The wording of the stage lines and empty states, the exact sample dates (all counted from today), and
how the board wraps on a narrow screen (it scrolls sideways, as the mockup's does).
