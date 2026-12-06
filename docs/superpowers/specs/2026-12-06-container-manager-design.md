# Container manager: the mockup's layout on one page

Date: 2026-12-06. Status: approved by the owner ("Mockup's layout only", then "Yes, build it").
Follows `2026-12-05-container-management-design.md`, which built the board and a page per container.

## Intent

The client's mockup (https://claude.ai/artifact/NwVgNoE7P7qF55m1ccBSba) shows the board and the chosen
container on one page: click a card and the container below changes, with the card outlined. Each job in
the load plan has its own colour, matching a mark beside the job in the table. The owner wants that layout,
still read-only.

## Goals

1. **One page, `/containers`:** title and intro, the board, the jobs waiting for a container, the chosen
   container (figures, stage note, load plan, jobs, jobs that could join, changes with the factory), then the
   "Every container" table and the sample note. The four headline figures above the board go: the board's
   column counts say the same (my call, to match the mockup).
2. **Choosing:** `?container=<number>` picks the container. Without it, the page shows the next container
   to load (the loading container with the soonest loading day; with none loading, the first card on the
   board). The chosen card is outlined and marked `aria-current`. Cards link to `?container=N` without
   scrolling, so the board stays where it is; rows of the "Every container" table link to
   `?container=N#container`, which scrolls to the container.
3. **Old links:** `/containers/<number>` forwards to `/containers?container=<number>#container`. Job pages
   link straight to the new address. A number that isn't a container is "not found", as before.
4. **A colour per job:** the eight categorical colours of the dataviz reference palette, in its order,
   as `--series-1` … `--series-8` in the theme. The container's jobs (in their table order) take slots 1
   to 8; a ninth job and later are chart grey. The same colour fills the job's block and a square beside
   its code in the jobs table, which serves as the legend. Labels inside blocks are in whichever of white
   and near-black reads better on the colour (after review: white on orange, aqua and pink was below 3:1).
5. **Fix:** no sample container is over the 24,000 kg limit. Container 26 holds 17 jobs (207%), because
   every finished job installed in the last three months comes from it. A finished job now comes from the
   newest container that arrived at least a week before its installation *and still has room*.

## Non-goals

The mockup's buttons (request removal, request to add, request a change, play the factory's reply), its
"Locked" badge, its "Install target" column, its dark theme.

## Anti-goals

- No money on the page; jobs still pass through `dataFor`.
- Colour only for identity here: the series colours never mean good, warn or bad, and nothing else in
  the app uses them.
- No flash: changing container keeps the board on screen (a search-param change keeps the page until the
  next one is ready, where a new `/containers/<n>` would show the loading outline).

## Approaches

- **One page with `?container=` (picked):** one address per container, no loading flash, old links forward.
- **`/containers/<n>` as the shared layout:** the path changes segment, so its loading outline blanks
  the page on every click.
- **Switch in the browser:** sends every container's details at once; the app's pages are server pages.

## Left to the builder

Card outline style, the swatch's size, how the chosen container's heading reads.
