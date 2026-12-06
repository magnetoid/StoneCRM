# Dashboard at a glance

Date: 2026-12-07. Status: built on the owner's word ("Dashboard next", after "no need approval" for the
first piece of the same work). Second of three pieces; the first was `2026-12-06-find-and-fit-design.md`.

## Intent

The owner asked for a better design and experience. Measured on a 1440 × 900 screen, the owner's dashboard
is 2,197 px tall and opens with 24 number tiles: the client's strip (11), the four headline figures, and
the nine-stage line, six of whose counts repeat the strip. The lists that say what to do today (overdue
payments, contracts) start at 1,575 px, under the charts. The dashboard should answer "what needs me
today" on the first screen.

## Goals

1. **No repeated numbers.** The nine-stage line card leaves the dashboard: the strip already shows where
   production stands, with the same links. `Dashboard.line` goes; `line.ts` stays for the strip, the
   pages and the `/jobs?stage=` filter.
2. **A shorter strip.** Still the client's strip, still first for owner and office, same tiles, order and
   links. Each tile is one compact box (number beside its label, the period under it) so both rows take
   about 200 px instead of 306.
3. **Work before history.** Order for every role: strip, headline figures, the site's two-week planner,
   lists of work (leads to call, the role's lists, low stock), containers, then the charts last.
4. **Figures that go somewhere.** A headline figure may carry `opens`: `#<list id>` on the same
   dashboard, or a page from that role's menu. The card is then a link; a list scrolls into view.
5. **Short lists.** A list shows its first five rows (they are already sorted, worst first) and a
   "Show all N" button that opens the rest in place.
6. **Quiet empties.** Lists with nothing in them don't get a card each: one line under the lists names
   them ("Nothing waiting: …").

## Non-goals

New numbers, new rules for what counts as overdue, real data, the charts' look, the job sheet, the phone
layout beyond what the grid already does.

## Anti-goals

- No money reaches drafter, site or production (`dataFor` and the page's props are unchanged).
- A figure never links to a page its role can't open.
- The strip's numbers and links don't change: it is the client's.

## Approaches

- **Reorder and trim (picked):** same rules and data, fewer tiles, work first. Small, and every number
  stays where the tests already pin it.
- **A single "Today" feed** mixing all lists into one ranked list: needs a rule for ranking a late
  payment against a late drawing, which nobody has given.
- **Tabs (Today / Pipeline / Charts):** hides the client's strip behind a click.

## Left to the builder

Tile sizes, the wording of the quiet line, how the link shows on a figure card.
