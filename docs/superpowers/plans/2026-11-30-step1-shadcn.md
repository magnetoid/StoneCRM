# Step 1: Editor on shadcn/ui. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the preview page's controls on shadcn/ui (Tailwind CSS 4) with no change in what
the page does.

**Architecture:**
- Add Tailwind 4, PostCSS and shadcn (style `base-nova`, shadcn's style built on Base UI) to `web/`, set up for this app on its own.
- Map today's colours and fonts onto shadcn's theme variables.
- Swap the editor's hand-styled controls for shadcn components.
- The page layout (three columns, breakpoints at 1180 and 760 px), the drawing-sheet frame and the
  title block stay as the app's own CSS, in `@layer components`.
- The 3D viewer is not touched.
- The design names ScrollArea and Tooltip. Both are left out: the panels keep their native
  scrolling and the number fields keep their `title` text, so behaviour stays exactly the same.

**Tech Stack:**
- Next.js 16.4, React 19.3, TypeScript 7 (`npm run typecheck`), vitest 5
- Tailwind CSS 4 with `@tailwindcss/postcss`
- shadcn/ui `base-nova` on `@base-ui/react`, lucide-react

**Spec:** `docs/superpowers/specs/2026-11-30-janus-in-app-design.md`, Design section 1 (shadcn/ui).

## Global Constraints

- **No behaviour change.** Same features, same text, same ids (`field-…`, `row-N`), same ARIA
  (`aria-label`, `aria-invalid`, `aria-live`, `role="alert"`), same keyboard behaviour (arrows ±1,
  Shift+arrows ±10).
- **Colours.** The same values as today:

  | Today's name | Value | shadcn role |
  | --- | --- | --- |
  | ground | `#dde1df` | `background` |
  | sheet | `#f6f7f5` | `card` |
  | paper | `#e9ecea` | `muted`, `secondary`, `accent` |
  | ink | `#1e2a33` | `foreground` |
  | graphite | `#56626b` | `muted-foreground` |
  | rule | `#c5cccf` | `border`, `input` |
  | pearl | `#2f4a63` | `primary`, `ring` (hover `#253c51`) |
  | redline | `#b8382a` | `destructive` |
  | redline-wash | `#f6e4e1` | added as `redline-wash` |
  | ok | `#3d6a4e` | added as `ok` (wash `#e6efe8`) |

  The radius stays at 3 px.
- **Fonts.** Barlow for text (`--font-text`) and Barlow Semi Condensed for titles
  (`--font-title`), both loaded as now in `web/app/layout.tsx`.
- **Responsive steps.** Three columns above 1180 px, two up to 1180 px, one up to 760 px, with
  the title block under the view on phones.
- **Selects.** Both selects stay native `<select>` elements, using shadcn's `native-select`.
  They keep their option groups and work exactly as before.
- **Disk.** The disk is nearly full (about 2.3 GB free). Check `df -h /System/Volumes/Data`
  before installing, and stop if under 1 GB.
- **Branch.** Work on a new local branch, `janus-in-app`, cut from `initial-test`. Do not push.
- **Commits.** Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

Each of these is checked in the browser in Task 2, Step 5:

1. **A partly typed number** (`""`, `"9"`, `"abc"`, `"900."`):
   - the field keeps what was typed
   - text that isn't a number turns the field red with `aria-invalid="true"` and doesn't move
     the model
   - arrow keys still nudge
2. **Opening a JSON file from disk.** The spec select shows the file's name as its first, blank
   option. Picking a listed spec afterwards loads it.
3. **Phone width (375 px):**
   - no sideways scrolling
   - the title block sits under the view
   - both selects fit the width
4. **Keyboard only.** Every control can be reached with Tab and shows a visible pearl focus ring,
   on both the sheet and the paper backgrounds.
5. **Tailwind's base reset and the 3D view:**
   - the canvas still fills the sheet
   - the model is framed on first load, with no blank view until you interact with it
   - the inner frame line and the title block sit above the canvas

---

### Task 1: Tailwind 4, shadcn and the theme

**Files:**
- Modify: `package.json`, adding:
  - dependencies `@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge`,
    `lucide-react`, `tw-animate-css`
  - devDependencies `tailwindcss@^4`, `@tailwindcss/postcss@^4`, `shadcn`
- Create: `web/postcss.config.mjs`, with the `@tailwindcss/postcss` plugin only
- Create: `web/components.json` for this app:
  - `style`: `base-nova`, `rsc`: true, `tsx`: true, `iconLibrary`: `lucide`
  - `tailwind.css`: `app/globals.css`
  - `baseColor`: `neutral`
  - aliases `@/components`, `@/lib/utils`, `@/components/ui`, `@/lib`, `@/hooks`
- Modify: `web/tsconfig.json`, adding `"baseUrl": "."` and `"paths": { "@/*": ["./*"] }`
- Create: `web/lib/utils.ts`, exporting `cn(...inputs: ClassValue[]): string` (clsx +
  tailwind-merge)
- Create: `web/components/ui/` with `button`, `input`, `label`, `native-select`, `table`,
  `badge`, `alert` and `separator`, added with the shadcn CLI
- Modify: `web/app/globals.css`. The top gets:
  - `@import "tailwindcss"; @import "tw-animate-css"; @import "shadcn/tailwind.css";`
  - `:root` theme variables with the values from Global Constraints
  - an `@theme inline` block that maps them to `--color-*`
  - `--font-sans: var(--font-text), "Helvetica Neue", Arial, sans-serif`
  - `--font-heading: var(--font-title), var(--font-text), sans-serif`
  - `--radius: 0.1875rem`

  Today's CSS stays below it, unchanged, for now.

**Interfaces:**
- Produces:
  - `cn()` from `@/lib/utils`
  - the components `Button`, `Input`, `Label`, `NativeSelect`, `NativeSelectOptGroup`,
    `NativeSelectOption`, `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`,
    `TableCell`, `Badge`, `Alert`, `AlertDescription` and `Separator`, from
    `@/components/ui/<name>`
  - the Tailwind colour names `background`, `foreground`, `card`, `muted`, `muted-foreground`,
    `border`, `input`, `ring`, `primary`, `primary-foreground`, `destructive`, `redline-wash`,
    `ok`, `ok-wash` and `paper`

- [ ] **Step 1: Cut the branch and check the disk.**
  `git switch -c janus-in-app` and `df -h /System/Volumes/Data`. More than 1 GB must be free.
- [ ] **Step 2: Install the packages above.** Then add the eight components with
  `npx shadcn@latest add button input label native-select table badge alert separator --cwd web`.
  If the CLI refuses because `web/` has no `package.json`, run it from the root with
  `-c web` instead. It must not overwrite `web/app/globals.css`; restore that file from git if
  it does.
- [ ] **Step 3: Add the theme block to `globals.css`** as listed under Files.
- [ ] **Step 4: Check nothing broke.**

  | Command | Must give |
  | --- | --- |
  | `npm run typecheck` | No errors |
  | `npm test` | 150 passed, 5 skipped |
  | `npm run web:build` | Succeeds |

  Then open http://localhost:3007 (preview `monument-preview`) and compare it with before. It
  should look the same: today's CSS is unlayered, so it still wins over Tailwind's layers.

### Task 2: Rebuild the editor's controls

**Files:**
- Create: `web/app/sizes.tsx`. Move `SizeRow` and `NumberField` here from `editor.tsx`, both
  exported, with props unchanged.
- Create: `web/app/title-block.tsx`. Move `TitleBlock` here, exported.
- Modify: `web/app/editor.tsx`. Keep the state and handlers. Change only the markup.
- Modify: `web/app/globals.css`. Delete every rule the components replace. What remains, inside
  `@layer components`:
  - `.app`, `.workspace` and the panel grid, with both breakpoints
  - `.view`, `.sheet` with its `::before` inner frame, `.viewer-canvas` and `.view-hint`
  - `.title-block`, with its phone rules
  - the `.sizes` row markers for a selected row and a row with an issue
- Modify: `README.md`, Layout: add `components/ui/  shadcn/ui components (base-nova)` under
  `web/`.
- Modify: `CLAUDE.md`, project notes: "The web UI uses shadcn/ui (style base-nova). Add
  components with the shadcn CLI into `web/components/ui`; do not hand-style buttons, inputs or
  selects."

**Interfaces:**
- Consumes: Task 1's components and colour names.
- Produces:
  - `SizeRow` and `NumberField` from `web/app/sizes.tsx`
  - `TitleBlock` from `web/app/title-block.tsx`

  Later steps add saved-job controls to the top bar and to the checks panel.

**Control mapping** (everything else stays as it is):

| Today | Becomes |
| --- | --- |
| Spec select, Cemetery section select | `NativeSelect` with `NativeSelectOptGroup` / `NativeSelectOption`, with the `Label` beside or above |
| Open file, Undo N changes | `Button variant="outline" size="sm"` |
| Queue build | `Button` at full width. Same disabled rule, same text. |
| Show in form | `Button variant="link" size="sm"`, with no padding |
| Sizes table | `Table` and its parts |
| Number field | `Input`, with every current attribute and handler. An edited field gets a 2 px `primary` bottom border. A field with `aria-invalid` gets a destructive border and the `redline-wash` background. |
| "N problems" | `Badge variant="destructive"` |
| "No problems…" | `Alert` in the `ok` colours |
| Each issue, each failed-build message | `Alert variant="destructive"`, inside the existing `<ul>` |
| Line above Queue build | `Separator` |

- [ ] **Step 1: Move the components into their own files.** Move `SizeRow`, `NumberField` and
  `TitleBlock` into `sizes.tsx` and `title-block.tsx`, unchanged. Then run `npm run typecheck`:
  no errors.
- [ ] **Step 2: Swap the controls** following the table above.
- [ ] **Step 3: Remove the replaced CSS from `globals.css`.** Keep what Files lists, inside
  `@layer components`.
- [ ] **Step 4: Run the checks.** `npm run typecheck` gives no errors, `npm test` gives
  150 passed and 5 skipped, and `npm run web:build` succeeds.
- [ ] **Step 5: Check in the browser.** Use the dev server.
  - Each Review Focus item, at 1440×900 and at 375×812.
  - Change Karaolis headstone h to 520: the view redraws, and the checks show "The stacked parts
    reach 1270 mm but envelope.h is 1250 mm (20 mm over)." with a 1-problem badge. Queue build
    is disabled.
  - "Show in form" focuses the headstone h field.
  - Undo brings back 500, and the all-clear.
  - Choosing Rookwood › Anglican 8 on Lezes shows its section problem.
  - Clicking a part in the view marks its row.
  - Queue build on Karaolis writes a file to `queue/`. Delete that file afterwards.
  - Reset the viewport to desktop when done.
- [ ] **Step 6: Commit** `web/`, `package.json`, `package-lock.json`, `README.md`, `CLAUDE.md`
  and `docs/superpowers/` with the message "Step 1: editor on shadcn/ui".
