# monu-ment

Monument design app for Metropolis Monuments. A written brief becomes a spec (JSON), and the
spec becomes a SketchUp model that matches the drawing to the millimetre.

This repository follows the "Monument design app: vibe coding starter kit" (29 November 2026),
which runs the initial test as six sessions. `CLAUDE.md` holds the rules for the coding agent.

## Status

| Session | What | State |
| --- | --- | --- |
| 1 | Spec schema, reference jobs, validator | done |
| 2 | Cemetery rules | done |
| 3 | SketchUp builder: headstone on base | not started (needs SketchUp Pro) |
| 4 | SketchUp builder: full monument | not started (needs SketchUp Pro) |
| 5 | Picture and brief to spec | done (live test passed via `claude -p`; API path not run yet, no key) |
| 6 | Preview page | page done: edits redraw and re-check; Build writes to `queue/`. The SketchUp watcher waits for sessions 3 and 4 |

## Layout

```
spec/
  monument.schema.json   JSON Schema (schema_version 0.2.0)
  reference/             Karaolis (headstone on base) and Lezes (full monument)
  jobs/                  Bouzounis, Tzifas and Sourlango: the past jobs for the test protocol
  draft/                 the v0 templates file the schema started from
  layout.ts              turns relative placements into absolute boxes
  validator.ts           schema check, geometry checks, then cemetery rules
  rules.ts               applies rules/cemetery-rules.json to a placed spec
  validate.ts            command-line validator
  provenance.ts          checks every dimension is given by the brief or assumed
  output-schema.ts       derives the schema sent to the model from monument.schema.json
scripts/
  spec-from-brief.ts     brief (and picture) to spec: one Claude request, then the checks
  spec-prompt.md         the instructions the model gets
rules/                   cemetery rules as data, with their own JSON Schema
library/                 reusable SketchUp parts (later)
sketchup-extension/      Ruby builder (sessions 3 and 4)
web/                     Next.js preview page (session 6)
  app/                   the page, the 3D view (three.js) and the Build action
  components/ui/         shadcn/ui components (style base-nova, Tailwind CSS 4)
  lib/                   form edits, the 3D scene, the queue writer, spec file listing
tests/                   test suite; tests/briefs holds the five briefs and what each must produce
components.json          shadcn/ui config (at the root, where package.json is)
docs/superpowers/        design and plan documents
sketchup.json            MCP config for the SketchUp extension
```

## Commands

```bash
npm install
npm test
npm run validate -- spec/reference/karaolis.json spec/reference/lezes.json
npm run validate -- spec/jobs/*.json
npm run validate -- --list-sections
npm run validate -- --cemetery rookwood --section anglican_8 spec/reference/lezes.json
npm run spec-from-brief -- --brief tests/briefs/01.txt --cemetery woronora --section olive_grove
npm run spec-from-brief -- --brief tests/briefs/05.txt --image tests/briefs/05.png --cemetery rookwood --section eastern_orthodox --out spec.json
npm run test:briefs
npm run web
npm run web:build
```

`spec-from-brief` uses the API when `ANTHROPIC_API_KEY` is set, otherwise the signed-in
`claude` CLI (`--via api` or `--via claude-code` picks one). The API path turns on server-side
fallbacks: if a safety classifier declines, the API retries on a fallback model.
`npm run web` starts the preview page at http://localhost:3007. Pick a spec (the reference jobs, the
past jobs, or anything `npm run test:briefs` drafted), change a size, and the view redraws and the checks
re-run. Build is enabled once the spec has no problems.

`npm run test:briefs` is the session 5 pass test. It calls Claude for all five briefs, so it is
not part of `npm test`, and it writes each spec and its problems to `tests/briefs/out/`.

## Build queue

The Build button checks the spec again on the server, then writes it to `queue/` (or to
`MONUMENT_QUEUE_DIR`, for a folder the SketchUp machine shares). A watcher on that machine builds
each file with `build_from_spec`. The watcher is not written yet; it comes with the builder
(sessions 3 and 4).

- File names are `<UTC time>-<job>.json`, e.g. `20261129T230112Z-karaolis.json`, so name order
  is queue order. A second build of the same job in the same second gets `-2`, `-3`.
- Each file is written as `.<name>.tmp` and then renamed, so a watcher that skips dot files never
  reads half a file.
- Only specs that pass the validator, including their cemetery section's rules, are written.
