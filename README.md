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
| 5 | Picture and brief to spec | not started |
| 6 | Preview page | not started |

## Layout

```
spec/
  monument.schema.json   JSON Schema (schema_version 0.1.0)
  reference/             Karaolis (headstone on base) and Lezes (full monument)
  draft/                 the v0 templates file the schema started from
  layout.ts              turns relative placements into absolute boxes
  validator.ts           schema check, geometry checks, then cemetery rules
  rules.ts               applies rules/cemetery-rules.json to a placed spec
  validate.ts            command-line validator
rules/                   cemetery rules as data, with their own JSON Schema
library/                 reusable SketchUp parts (later)
sketchup-extension/      Ruby builder (sessions 3 and 4)
web/                     Next.js preview page (session 6)
tests/                   test suite, briefs and expected results
sketchup.json            MCP config for the SketchUp extension
```

## Commands

```bash
npm install
npm test
npm run validate -- spec/reference/karaolis.json spec/reference/lezes.json
npm run validate -- --list-sections
npm run validate -- --cemetery rookwood --section anglican_8 spec/reference/lezes.json
```
