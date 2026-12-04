# Better feel: loading, motion, colour and clickable rows

Approved by the owner on 2026-12-03 ("Yes, build it").

## Why

The pages work, but clicking a page in the menu shows nothing until the new page is ready, so it
feels stuck. Every number and badge is the same grey, so an overdue payment looks like any other
figure. Only the family name in a row opens the job. The owner asked for a better look and feel,
with small animations.

## Goals

- Something on screen the moment a page is clicked.
- One opening moment per page: the headline numbers count up and their cards settle in.
- Colour that says something: red for overdue and late, amber for waiting on money, green for done.
- A whole row opens its job.
- Animations switch off when the computer asks for reduced motion.

## Non-goals and limits

- No new look: shadcn's neutral theme, Geist and the owner's corners stay. Buttons, fields and
  selects stay shadcn's own (CLAUDE.md).
- No motion on every section or every hover. One entrance moment, plus motion that answers a click.
- The editor (`/`) and the sign-in page keep their own layouts; they get no loading placeholder.

## Approaches

1. **Next.js loading files and CSS animations (chosen).** A `loading.tsx` in each page's folder shows
   a grey outline of the page while the server works. Entrances use tw-animate-css, already installed.
   Counting numbers is one small client component. No new package.
2. A motion library (Framer Motion). More capable, but it adds a package and a client boundary around
   the server-drawn pages, for effects CSS already does.
3. One root `loading.tsx`. Fewer files, but it would also flash a dashboard-shaped outline over the
   editor and the sign-in page.

## Design

- **Loading:** `web/app/page-skeleton.tsx` draws the shared header, an intro line, four figure cards
  and a table card in shadcn `Skeleton`s. Every folder under `web/app` with a `page.tsx`, except the
  editor and sign-in, has a `loading.tsx` that renders it. A test checks none is missing.
- **Headline figures:** one `FigureCard` (in `sample-shell.tsx`) for the list pages and the dashboard.
  It shows a small icon chip (by label, `web/app/figure-icons.ts`), the value counting up, and the
  detail. Cards fade and rise 8 px, 60 ms apart.
- **Counting:** `web/lib/count.ts` `tween(text, progress, from)` moves the first number in a figure
  ("$837,140", "12 days") and keeps its format. `web/app/count-up.tsx` runs it for 700 ms. It counts
  only when the card is drawn in the browser (moving between pages, switching "Viewing as"). On a
  full page load the server's number is already on screen and stays, so nothing flashes.
- **Colour:** the theme gains `--warn` and `--warn-wash` (amber) beside the existing ok and redline
  colours. Figures carry an optional `tone` ("good", "warn" or "bad"). Overdue payments are bad;
  payments to chase, money a family owes and permits not applied are warn. Stage badges use
  `stageTone`: installed is warn while chasing payment (good for roles without money), completed is
  good, cancelled is outlined.
- **Rows:** `ClickableRow` (client) opens its job when the row is clicked anywhere, keeps the family
  link for the keyboard, and leaves text selection and Cmd/Ctrl-click alone. Dashboard rows open the
  job's side panel the same way.
- **Answering a click:** switching "Viewing as" cross-fades the dashboard. The stage bars grow from
  the left when the dashboard opens. Menu items fade their highlight.
- **Reduced motion:** `globals.css` cuts every animation and transition to almost nothing.

## Left to the builder

Exact icon choices, durations within 150 to 700 ms, and skeleton sizes.
