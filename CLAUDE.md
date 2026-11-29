# Monument app: rules for the coding agent

## Units
- All dimensions are millimetres.
- In SketchUp Ruby, write lengths as 1000.mm. Never pass a bare number as a length.

## Source of truth
- The spec JSON is the only source of dimensions.
- The builder and the preview read the spec. They never invent or adjust a dimension.

## Parts
- Standard parts are built by code from spec parameters.
- Crosses, columns, carvings and lettering are library files that the builder places.
  Never generate them.

## Schema
- A schema change bumps schema_version and updates every file in spec/reference
  in the same commit.

## Tests
- A session is done when the test suite passes and both reference jobs validate.
- Builder work is done when every part's bounding box matches the spec within 1 mm.

## Scope
- Do one session's task at a time. Do not start the next session's work.
- Commit after each passing session.

## Project notes (added after session 1)
- Commands: `npm test` runs the suite; `npm run validate -- <spec.json>...` checks specs;
  `npm run typecheck` runs tsc.
- Axes: x side to side, y back (head end) to front (foot end), z up. Sizes are w (x), d (y), h (z).
- Placement: each part stands `on` "ground" or an earlier part. `spec/layout.ts` is the
  placement rule. The SketchUp builder and the web preview must place parts exactly as it does.
- `to_confirm` in a spec lists readings the drafter has not checked yet. Keep it up to date
  when a value changes.
- Cemetery rules live in `rules/cemetery-rules.json` as data; `spec/rules.ts` applies them.
  The general rules always run. Section rules run for the cemetery and section given to the
  validator, or else the spec's `job.cemetery` and `job.section` (ids from the rules file).
  Height rules measure to the apex, cross included, as both rule books say.
- The original drawing sets are outside the repo, in ~/Downloads/DESIGNS on the dev Mac.
