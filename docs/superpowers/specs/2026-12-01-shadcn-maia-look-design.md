# StoneCRM: the shadcn site's look

Approved by the owner on 2026-12-01.

## Intent

The owner finds StoneCRM's corners "too sharp" and the look too much its own. They pointed at
https://ui.shadcn.com and said it looks nicer. StoneCRM should look like that site: a white page,
black buttons, soft rounded corners, light grey inputs, the Geist font.

The app already uses shadcn/ui for every control and the menu. What differs is the style it was
installed in (Nova, a compact style with small corners) and the app's own theme on top: granite and
drawing-paper colours, 3 px corners, the Barlow fonts, and a drawing-sheet frame around the editor's
3D view. ui.shadcn.com's own examples use shadcn's Maia style (buttons `rounded-4xl`, cards
`rounded-2xl`), checked on 2026-12-01 against the registry at `ui.shadcn.com/r/styles/base-maia/`.

## Goals

- The components are shadcn's Base UI components in the Maia style (`base-maia`).
- The theme is shadcn's standard neutral theme: its colours and its corner size (`--radius`
  0.625rem), light only.
- The font is Geist, as on ui.shadcn.com.
- Every page keeps its layout and behaviour: editor, dashboard, library, Janus, users, sign-in.

## Non-goals

- No page re-layouts and no shadcn "blocks" (the bigger rebuild the owner did not pick).
- No dark mode. The page stays light only.
- No new features, no change to what any role sees.

## Anti-goals

- A page that lost a control, a check or a role rule in the swap.
- Hand-styled buttons, inputs or selects (CLAUDE.md).
- Fixes we made to the shadcn components by hand, lost because the components were reinstalled.

## Constraints

- Components are added with `npx shadcn add` from the repo root and land in `web/components/ui`;
  each must import `cn` from `@/lib/utils` (CLAUDE.md).
- `web/app/globals.css` holds the theme and the page's own structure only.
- Layouts use container queries, not media queries (CLAUDE.md).
- `tests/web.test.ts` must still find every drawn box within 1 mm of `spec/layout.ts`.
- Nothing goes live until the owner says so. Main is pushed and deployed only on their word.

## Approaches

1. **Stock shadcn look (picked).** Switch the style to Maia, reinstall the components, use shadcn's
   neutral theme and Geist. Pages keep their layout. Small: the theme file, the components and a
   few page styles change.
2. **Only rounder corners.** Keep the granite colours and Barlow and raise the corner size. Smallest,
   but fixes only the corners, not the rest of what the owner disliked.
3. **Full rebuild from shadcn blocks.** Approach 1 plus pages re-laid out from shadcn's examples
   (dashboard with charts, shadowed cards). Most "shadcn", much bigger, and staff relearn the pages.

The owner pointed at ui.shadcn.com, which is approach 1 with the Maia style.

## Decided

- Style `base-maia`, base colour neutral, `--radius` 0.625rem, Geist (via `next/font/google`).
- Changed after the owner saw it live (2026-12-01, "everything is rounded… just slightly less"):
  `--radius` 0.5rem, and Maia's largest corner (`--radius-4xl`, on buttons, fields, selects,
  badges and dialogs) at 1.5× the radius, 12 px, so controls are softly rounded rather than pills.
  Cards keep 1.8×, 14.4 px.
- The app's extra colours stay, re-picked in shadcn's neutral palette: red for problems
  (`destructive`, with a light wash) and green for passing checks (`ok`, with a light wash).
  Granite, paper and pearl go.
- The editor's drawing-sheet frame becomes a plain shadcn card around the 3D view. The title block
  keeps the same job facts, set as a plain shadcn-styled list.
- The collapsed menu keeps its two-letter mark (SC).

## Left to the builder

- How each page's own structure (`.app`, `.workspace`, `.panel`, the title block) is restyled to sit
  well with Maia's spacing, as long as the layout and the container-query breakpoints stay.
- Which arbitrary text sizes and `font-heading` uses in the pages to keep, drop or map to Maia's
  defaults, as long as headings still read as headings.
