// Usage:
//   npm run validate -- [--cemetery <id> --section <id>] <spec.json> [more specs...]
//   npm run validate -- --list-sections
// Without --cemetery and --section, a spec's own job.cemetery and job.section are used.
// The general rules always apply. Exits 1 if any spec fails.

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { validateSpec } from "./validator.ts";
import { cemeteryRules } from "./rules.ts";

const USAGE = "Usage: npm run validate -- [--cemetery <id> --section <id>] <spec.json> [more specs...]";

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      cemetery: { type: "string" },
      section: { type: "string" },
      "list-sections": { type: "boolean" },
    },
  });
} catch (err) {
  console.error(`${(err as Error).message}\n${USAGE}`);
  process.exit(2);
}

if (args.values["list-sections"]) {
  for (const c of cemeteryRules.cemeteries) {
    for (const s of c.sections) {
      const aliases = s.aliases?.length ? ` (also ${s.aliases.join(", ")})` : "";
      console.log(`--cemetery ${c.id} --section ${s.id}${aliases}  ${c.name}, ${s.name}`);
    }
  }
  process.exit(0);
}

const files = args.positionals;
if (files.length === 0) {
  console.error(USAGE);
  process.exit(2);
}

let failed = 0;
for (const file of files) {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
  } catch (err) {
    console.log(`FAIL ${file}\n  Could not read JSON: ${(err as Error).message}`);
    failed++;
    continue;
  }
  const result = validateSpec(data, { cemetery: args.values.cemetery, section: args.values.section });
  const against = result.checkedAgainst ? ` (${result.checkedAgainst})` : "";
  if (result.ok) {
    console.log(`ok   ${file}${against}`);
  } else {
    failed++;
    console.log(`FAIL ${file}${against}`);
    for (const issue of result.issues) console.log(`  ${issue.message}`);
  }
}
process.exit(failed ? 1 : 0);
