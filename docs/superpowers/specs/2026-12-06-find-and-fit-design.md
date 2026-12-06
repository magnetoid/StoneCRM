# Find and fit: search, tables that fit, a menu that fits

Date: 2026-12-06. Status: built on the owner's word ("no need approval"). First of three design pieces the owner asked for
("improve more design and user and interface experience"); the dashboard and the overall look follow.

## Intent

Things that get in the way every day, measured on the local app as the owner at 1440 × 900 and on a phone:
nothing can be searched (108 jobs, 104 families); Jobs is 1,316 px wide in 1,096 px, so Price and Balance are
off-screen; the menu's 19 items need 1,012 px and get 734 px; a wrong address is an empty page (white "404"
on white, no link back); an expired sign-in gets a server error before the sign-in page.

## Goals

1. **Search on Jobs and Clients.** A search box above each table. Typing narrows the rows after a short pause;
   the address carries it (`/jobs?q=haddad&stage=design`, `/clients?q=…`), so a search can be reloaded and
   linked. Jobs matches family, contact, cemetery, section, grave and order code; Clients matches family,
   contact, phone and email. Case and accents don't matter. On Jobs the stage counts show the matches at each
   stage. No match: "No jobs match "…"" with a link that clears the search.
2. **Jump to.** A "Search" row at the top of the menu, also opened with ⌘K / Ctrl+K: type a family, an order
   code, a container number or a page name, pick with the arrow keys and Enter. Results come from a new guarded
   route (`/api/search?q=`), at most eight per kind, and only what the role may open: jobs for everyone,
   families (to `/clients/<family>`) and containers only for roles that have those pages, pages from the
   role's menu. No money in results. Fewer than two letters shows the role's pages only.
3. **Tables that fit.** At the width beside the open menu on a 1440 px screen (1,184 px), no table on any
   page scrolls sideways: Jobs puts cemetery over section and grave (as it puts family over contact) and lets
   "Where it is" wrap. Every other table page is measured the same way and fixed the same way if it overflows.
4. **Phone.** Under 640 px of page width, Jobs and Clients draw each row as a card (name, stage, where it is,
   cemetery; balance for roles with money; phone and email for Clients), still one click to open. The stage
   filter becomes one line that scrolls sideways.
5. **A menu that fits.** Each group's label folds and unfolds its pages. Work and the group holding the current
   page start open, the rest folded; the browser remembers what was folded. Folded to icons, the menu shows
   every page as now.
6. **Not found, and errors.** A page beside the menu: "This page doesn't exist", with links to the dashboard
   and, under `/jobs/…`, `/clients/…` or `/containers/…`, back to that list. An error page with "Try again".
7. **Expired sign-in.** A browser holding an old sign-in goes to the sign-in page with no server error.

## Non-goals

The dashboard's layout and the look of pages (the next two pieces). Cards on a phone for tables other than
Jobs and Clients. Search inside notes, payments or stock. Sorting columns, paging. Saved searches.

## Anti-goals

- No money for drafter, site or production, in search results or cards (`dataFor`, as everywhere).
- No flash: typing in a search box keeps the page on screen (a search-param change, as on Containers).
- The new route answers 401 signed out and never lists a page or record the role can't open.
- Still sample data: nothing is saved.

## Approaches

- **Search in the address, filtered on the server (picked):** works the same when the records come from the
  database, can be linked, and combines with the stage filter. Costs a round trip per pause in typing.
- **Filter in the browser:** instant, but every row is already drawn by the server, so the tables would
  become browser components, and it stops working once the list is paged from a database.
- **Only the jump-to box:** least work, but doesn't answer "show me the Rookwood jobs with customs".

For the menu: folding groups (picked) over tighter rows, which cannot fit 19 rows and 5 labels in 734 px,
and over leaving it to scroll, which hides six pages from the owner.

## Left to the builder

The pause before a search runs (about 200 ms), the search box's place in the page, shadcn `command` for the
jump-to box, how a folded group shows that it holds the current page, the wording of the empty and error
pages, where folded groups are remembered (cookie or local storage).
