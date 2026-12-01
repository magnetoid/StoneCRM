# StoneCRM in the shadcn site's look: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** StoneCRM looks like ui.shadcn.com: shadcn's Maia components, its neutral theme, Geist, with every page keeping its layout.

**Architecture:** Reinstall the 15 shadcn components in the `base-maia` style with the CLI, replace the app's own theme in `web/app/globals.css` with shadcn's neutral one, then restyle the editor's page structure (drawing-sheet frame, title block) as plain shadcn-looking cards. No page markup changes beyond removing two hover overrides.

**Tech Stack:** Next.js 16, shadcn/ui (Base UI, `@base-ui/react`), Tailwind CSS 4, `next/font/google` (Geist), three.js, vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-shadcn-maia-look-design.md`

## Global Constraints

- Style `base-maia`, base colour neutral, `--radius` 0.625rem, font Geist.
- Light only: no dark mode, nothing sets `.dark`.
- No page re-layouts, no new features, no change to what any role sees.
- Components are added with `npx shadcn add` from the repo root into `web/components/ui`; each imports `cn` from `@/lib/utils`.
- No hand-styled buttons, inputs or selects. `globals.css` holds the theme and the page's own structure only.
- Layouts use container queries, not media queries.
- `tests/web.test.ts` must still pass (every drawn box within 1 mm of `spec/layout.ts`).
- Do not push or deploy. Commits stay on local main until the owner says so.

## Review Focus

1. Keyboard focus is visible on every control and on the editor's part rows: Maia's focus ring uses the light neutral `--ring`, which can be faint on white.
2. Narrow space beside the menu (the 1180 px and 760 px container queries): the editor stacks, and on a phone the title block sits under the view, as before.
3. The Users page's Set password dialog, the Add person form, and the dashboard's "Viewing as" select still open, work and close with the Maia components.
4. A part with a problem still stands out: the red edge and wash in the form, and the red outline in the 3D view.
5. Long names and emails in the menu footer and on the Users table truncate instead of breaking the rounded layout.

These are visual; Task 3's browser steps check each one.

---

### Task 1: Maia components

**Files:**
- Modify: `components.json` (`style`)
- Modify (CLI overwrite): `web/components/ui/{alert,badge,button,card,dialog,input,label,native-select,separator,sheet,sidebar,skeleton,table,textarea,tooltip}.tsx`, possibly `web/hooks/use-mobile.ts`
- Modify if the CLI touches them: `package.json`, `package-lock.json`, `web/app/globals.css` (revert any theme the CLI writes; Task 2 owns the theme)
- Test: `tests/ui-kit.test.ts`

**Interfaces:**
- Produces: the same component exports as today (same names and props), so no page changes. Maia components use the `font-heading` utility and the radius scale up to `rounded-4xl`, which Task 2 defines.

- [ ] **Step 1: Write the failing test** `tests/ui-kit.test.ts`

```ts
describe("the shadcn components", () => {
  it("are installed in the Maia style, as on ui.shadcn.com", () => {
    expect(JSON.parse(read("components.json")).style).toBe("base-maia");
  });
  it("have Maia's shapes: pill buttons and rounded cards", () => {
    expect(read("web/components/ui/button.tsx")).toMatch(/justify-center rounded-4xl/);
    expect(read("web/components/ui/card.tsx")).toMatch(/rounded-2xl/);
  });
  it("import cn from the app's utils and nothing from shadcn's own site", () => {
    for (const f of uiFiles) {
      expect(text(f), f).not.toMatch(/from ["']cn["']|IconPlaceholder|@\/app\/\(create\)/);
      if (/\bcn\(/.test(text(f))) expect(text(f), f).toMatch(/import \{ cn \} from "@\/lib\/utils"/);
    }
  });
  it("leave no `cn` package behind", () => {
    expect(JSON.parse(read("package.json")).dependencies).not.toHaveProperty("cn");
  });
});
```

- [ ] **Step 2: Run it.** `npx vitest run tests/ui-kit.test.ts`. Expected: FAIL on the style (`base-nova`) and the shapes; the import and package tests pass already.

- [ ] **Step 3: Switch and reinstall.** Set `"style": "base-maia"` in `components.json`, then from the repo root run `npx shadcn add --overwrite --yes alert badge button card dialog input label native-select separator sheet sidebar skeleton table textarea tooltip`. If the CLI writes `from "cn"`, change it to `from "@/lib/utils"`; if it adds the `cn` package, `npm uninstall cn`; if it changes `globals.css`, restore it (`git checkout web/app/globals.css`). Our current components carry no hand edits beyond the CLI's own output (checked against the Nova registry on 2026-12-01), so nothing else needs carrying over.

- [ ] **Step 4: Run it, the suite and the type check.** `npx vitest run tests/ui-kit.test.ts`, then `npm test` and `npm run typecheck`. Expected: all pass.

- [ ] **Step 5: Commit** `components.json web/components/ui web/hooks package.json package-lock.json tests/ui-kit.test.ts`: "Look: shadcn components in the Maia style".

### Task 2: shadcn's neutral theme and Geist

**Files:**
- Modify: `web/app/globals.css` (`:root`, `@theme inline`, `@layer base`; leave `@layer components` to Task 3)
- Modify: `web/app/layout.tsx` (fonts), `web/app/editor.tsx:316` and `web/app/janus/chat.tsx:257` (drop `hover:bg-primary-hover`)
- Modify: `web/app/viewer.tsx:19` (canvas colour), `web/lib/scene.ts:11-12` (`INK`, `REDLINE`)
- Test: `tests/theme.test.ts`

**Interfaces:**
- Consumes: Task 1's components (they use `rounded-4xl`, `font-heading`, `ring-ring/30`).
- Produces: theme colours `ok`, `ok-wash`, `redline-wash` still exist (used by `editor.tsx` and `sizes.tsx`); `paper` and `primary-hover` are gone.

- [ ] **Step 1: Write the failing test** `tests/theme.test.ts`

```ts
it("uses shadcn's neutral theme", () => {
  for (const [name, value] of [
    ["--radius", "0.625rem"], ["--background", "oklch(1 0 0)"], ["--foreground", "oklch(0.145 0 0)"],
    ["--primary", "oklch(0.205 0 0)"], ["--border", "oklch(0.922 0 0)"],
    ["--destructive", "oklch(0.577 0.245 27.325)"],
  ]) expect(rootVar(css, name), name).toBe(value);
});
it("maps shadcn's radius scale, up to Maia's pill buttons", () => {
  expect(css).toContain("--radius-2xl: calc(var(--radius) * 1.8)");
  expect(css).toContain("--radius-4xl: calc(var(--radius) * 2.6)");
});
it("keeps a theme colour for every one the pages use", () => {
  for (const name of ["ok", "ok-wash", "redline-wash"]) expect(css).toContain(`--color-${name}:`);
});
it("drops the old theme", () => {
  expect(css).not.toMatch(/#dde1df|--paper|--primary-hover/);
  expect(appSources.join("\n")).not.toMatch(/\b(?:bg|text|border)-(?:paper|primary-hover)\b/);
});
it("sets the page in Geist", () => {
  expect(layout).toMatch(/import \{[^}]*\bGeist\b[^}]*\} from "next\/font\/google"/);
  expect(layout).not.toMatch(/Barlow/);
});
it("draws the 3D view in the same neutral tones", () => {
  expect(scene).toContain('INK = "#0a0a0a"');
  expect(scene).toContain('REDLINE = "#e7000b"');
  expect(viewer).toContain('"#f5f5f5"');
});
```

`rootVar(css, name)` reads the value of `name` inside the `:root { … }` block. `appSources` is every `.ts`/`.tsx` file under `web/app` and `web/lib`.

- [ ] **Step 2: Run it.** `npx vitest run tests/theme.test.ts`. Expected: FAIL on every test.

- [ ] **Step 3: Replace the theme.**
  - `:root`: shadcn's neutral light values (`ui.shadcn.com/r/colors/neutral.json`, `cssVars.light`, including the chart and sidebar ones), plus `--ok: oklch(0.527 0.154 150.069)`, `--ok-wash: oklch(0.982 0.018 155.826)`, `--redline-wash: oklch(0.971 0.013 17.38)`. Keep `color-scheme: light` and the light-only comment.
  - `@theme inline`: map every colour as shadcn does, with `ok`, `ok-wash` and `redline-wash` added. Use the radius scale sm ×0.6, md ×0.8, lg ×1, xl ×1.4, 2xl ×1.8, 3xl ×2.2, 4xl ×2.6, and `--font-sans` / `--font-heading` set to Geist's variable.
  - `@layer base`: shadcn's own base (`* { @apply border-border outline-ring/50 }`, body `bg-background text-foreground`) plus the existing `html, body { height: 100% }`. Drop the body's own font size, line height and font family.
- [ ] **Step 4: Set the fonts and colours.** In `layout.tsx`, load `Geist` from `next/font/google` with `variable: "--font-geist-sans"` in place of both Barlow fonts. Drop `hover:bg-primary-hover` from the two buttons, since Maia's default button has its own hover. Set `INK = "#0a0a0a"`, `REDLINE = "#e7000b"` and the viewer's clear colour to `"#f5f5f5"`. Leave the stone colours alone: they show the granite.
- [ ] **Step 5: Run it, the suite and the type check.** `npx vitest run tests/theme.test.ts`, `npm test`, `npm run typecheck`. Expected: all pass.
- [ ] **Step 6: Commit** `web/app/globals.css web/app/layout.tsx web/app/editor.tsx web/app/janus/chat.tsx web/app/viewer.tsx web/lib/scene.ts tests/theme.test.ts`: "Look: shadcn's neutral theme and Geist".

### Task 3: The editor's sheet as a card, and the browser check

**Files:**
- Modify: `web/app/globals.css` (`@layer components`: `.panel`, `.view`, `.sheet`, `.view-hint`, `.title-block` and their container-query rules)
- Test: `tests/theme.test.ts` (one more test)

**Interfaces:**
- Consumes: Task 2's tokens (`--radius-2xl`, `--border`, `--muted`, `--card`).
- Produces: no new names; the class names `editor.tsx` and `title-block.tsx` use stay the same.

- [ ] **Step 1: Write the failing test** in `tests/theme.test.ts`

```ts
it("shows the 3D view in a plain card, not a drawing-sheet frame", () => {
  const sheet = rule(css, ".sheet");
  expect(sheet).toContain("var(--radius-2xl)");
  expect(sheet).not.toMatch(/var\(--foreground\)/);
  expect(css).not.toContain(".sheet::before");
});
```

`rule(css, selector)` returns the declarations of the first rule with that exact selector.

- [ ] **Step 2: Run it.** `npx vitest run tests/theme.test.ts`. Expected: FAIL (the sheet still has its ink frame and `::before`).
- [ ] **Step 3: Restyle the page structure.**
  - `.sheet`: a Maia card. Use `--radius-2xl`, a 1 px ring in `color-mix(in oklch, var(--foreground) 10%, transparent)`, `--muted` behind the canvas, no inner frame.
  - `.title-block`: a small white card (`--radius-xl`, the same ring, cells divided by `--border`, labels in `--muted-foreground`). Keep its place over the view and, on a phone, under it.
  - `.panel` and `.view`: keep the grid, and use `--background` and `--border` for the panel edges.
  - Keep every container-query breakpoint.
- [ ] **Step 4: Run it, the suite and the type check.** `npm test`, `npm run typecheck`. Expected: all pass, `tests/web.test.ts` included.
- [ ] **Step 5: Check in the browser** (`npm run web`, the seed accounts in `web/lib/db/local.ts`):
  - Sign-in: a wrong password shows the error; the right one opens the dashboard.
  - Dashboard as owner, office, drafter, site and production: the owner can switch with "Viewing as"; no prices for the last three.
  - Editor: pick a spec, change a size, see the view redraw and the checks re-run. Make a problem and see the red edge in the form and the red outline in the view (Review Focus 4). Queue build.
  - Users: add a person, change a role, open and close Set password (Review Focus 3); long names and emails truncate (Review Focus 5).
  - Library and Janus open.
  - Tab through each page and see the focus on every control and part row (Review Focus 1).
  - Narrow the pane below 1180 px and below 760 px on the editor (Review Focus 2).
  - Compare the look side by side with ui.shadcn.com. No server errors in the log.
- [ ] **Step 6: Commit** `web/app/globals.css tests/theme.test.ts`: "Look: the editor's view in a plain card".

### Finish

- [ ] `npm test`, `npm run typecheck`, and `env -u DATABASE_URL -u BETTER_AUTH_SECRET -u BETTER_AUTH_URL npm run web:build`. Expected: all exit 0.
- [ ] Update `CLAUDE.md`'s shadcn note: style base-maia, the neutral theme, and that `globals.css` no longer holds a drawing-sheet frame. Commit with the last task.
- [ ] Do not push. Ask the owner whether to push and deploy.
