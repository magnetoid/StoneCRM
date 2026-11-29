// Usage: npm run validate -- <spec.json> [more specs...]
// Exits 1 if any spec fails.

import { readFileSync } from "node:fs";
import { validateSpec } from "./validator.ts";

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Usage: npm run validate -- <spec.json> [more specs...]");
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
  const result = validateSpec(data);
  if (result.ok) {
    console.log(`ok   ${file}`);
  } else {
    failed++;
    console.log(`FAIL ${file}`);
    for (const issue of result.issues) console.log(`  ${issue.message}`);
  }
}
process.exit(failed ? 1 : 0);
