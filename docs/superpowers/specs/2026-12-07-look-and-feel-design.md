# Look and feel

Date: 2026-12-07. Status: built on the owner's word ("Look and feel next", after "no need approval" for the
first piece of the same work). Third of three pieces, after `2026-12-06-find-and-fit-design.md` and
`2026-12-07-dashboard-glance-design.md`.

## Intent

Every page is white cards on a white page beside a near-white menu, so nothing reads as a surface, and
the app has no mark of its own: the menu says "StoneRM" in plain type and, folded, "SC" (left from the
old name). The app should look like one product, with the page, its cards and its header told apart at a
glance, without leaving shadcn's Maia style or adding colour that says nothing.

## Goals

1. **A ground under the cards.** The page area and the menu share one faint warm grey (`--ground`, the
   colour of honed stone); cards, the header, popovers and the editor's panels stay white. Grey text
   (`--muted-foreground`) is a step darker so it still passes 4.5:1 on the ground.
2. **A mark.** A small headstone (`BrandMark`) beside "StoneRM" in the menu, alone when the menu is
   folded, and over the sign-in card.
3. **One header.** Every page beside the menu draws its header with `PageHeader`, which stays at the top
   while the page scrolls. The editor keeps its own: it doesn't scroll.
4. **Quieter table headings.** Column headings are small and grey, so the rows are what you read.
5. **Say "sample" once.** The "Sample data" badge stays; the sentence repeated under every title goes
   (the badge carries it as its tooltip).

## Non-goals

Dark mode, a new typeface, shadows, new components, the editor's layout, the charts, any change to
what a page shows or who sees it.

## Anti-goals

- No colour that doesn't say something: the ground is a grey, and the tones (`--ok`, `--warn`, red) and
  the load plan's series colours are untouched.
- No hand-styled buttons, inputs or selects.
- Nothing may hide under the sticky header: a figure's list still scrolls into view below it.

## Approaches

- **Ground, mark, one header (picked):** three tokens and two small components; every page changes at
  once and stays Maia.
- **shadcn's "stone" base colour throughout:** warms every grey, borders and text included. A bigger
  swing at the owner's chosen neutral theme than was asked for.
- **Shadows and a coloured accent:** depth by shadow and a brand colour on buttons. The colour would say
  nothing, against the rule the app already keeps.

## Left to the builder

The exact greys, the mark's drawing, the header's height and blur.
