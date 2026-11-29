#!/usr/bin/env node
// Stands in for `claude -p` in tests. FAKE_CLAUDE_MODE picks the reply:
// echo (default) returns what it was given, error and garbage imitate failures.
import { readdirSync, readFileSync } from "node:fs";

const stdin = readFileSync(0, "utf8");
const mode = process.env.FAKE_CLAUDE_MODE ?? "echo";
if (mode === "error") {
  console.log(JSON.stringify({ type: "result", is_error: true, result: "Failed to authenticate" }));
  process.exit(1);
}
if (mode === "garbage") {
  console.log("not json");
  process.exit(1);
}
const structured_output = { args: process.argv.slice(2), cwd: process.cwd(), files: readdirSync("."), stdin };
console.log(JSON.stringify({ type: "result", is_error: false, result: "", structured_output }));
