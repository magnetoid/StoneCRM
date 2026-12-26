// npm run db:demo: fills a database that has no jobs with the invented practice records, dated from
// today. `npm run db:demo -- --clear` removes every record and its history, keeping the accounts. The
// owner runs both from the server's own terminal.

import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { todayInSydney } from "../web/lib/crm/today.ts";
import { closeDb, getDb } from "../web/lib/db/index.ts";
import { clearDemo, fillDemo } from "./demo/fill.ts";

const USAGE = "Usage: npm run db:demo [-- --clear]";

/** Only the word itself, typed exactly, clears the records. */
export const confirmsClear = (typed: string): boolean => typed === "clear";

async function ask(question: string): Promise<string> {
  const lines = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
  try {
    process.stdout.write(question);
    const { value, done } = await lines[Symbol.asyncIterator]().next();
    if (!process.stdin.isTTY) process.stdout.write("\n");
    return done ? "" : value;
  } finally {
    lines.close();
  }
}

async function main(argv: string[]): Promise<number> {
  const clear = argv.length === 1 && argv[0] === "--clear";
  // Anything else typed is a mistake, and must not fill the database.
  if (argv.length && !clear) {
    console.error(USAGE);
    return 1;
  }
  try {
    if (clear) {
      if (!confirmsClear(await ask("Type clear to remove every record and all history (accounts are kept): "))) {
        console.error("Nothing was removed.");
        return 1;
      }
      await clearDemo(getDb());
      console.log("Every record is removed. The accounts are kept.");
    } else {
      const { clients, leads, jobs, containers } = await fillDemo(getDb(), todayInSydney());
      console.log(`Added ${clients} clients, ${leads} leads, ${jobs} jobs and ${containers} containers of practice records.`);
    }
    return 0;
  } catch (error) {
    // Drizzle's own message is the whole query; what went wrong is its cause. A refused connection
    // has no message at all, only a code.
    const { message, cause } = error as Error;
    const why = (cause ?? error) as Error & { code?: string };
    console.error(why.message || why.code || message);
    return 1;
  } finally {
    await closeDb();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.argv.slice(2));
