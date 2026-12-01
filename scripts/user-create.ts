// npm run user:create -- --role owner <email>
// Makes an account from the server's own terminal, which is how the first owner gets one. It asks for
// the name and the password; the password is typed without echo and is never taken as an argument.

import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { pathToFileURL } from "node:url";
import { getAuth } from "../web/lib/auth/server.ts";
import { MIN_PASSWORD } from "../web/lib/auth/auth.ts";
import { isRole } from "../web/lib/auth/roles.ts";
import { ROLES, type Role } from "../web/lib/crm/dashboard.ts";
import { closeDb } from "../web/lib/db/index.ts";

const USAGE = `Usage: npm run user:create -- --role <${ROLES.map((r) => r.id).join("|")}> <email>`;

export function parseCreateArgs(argv: string[]): { role: Role; email: string } | { error: string } {
  const at = argv.indexOf("--role");
  const role = at === -1 ? undefined : argv[at + 1];
  const rest = argv.filter((_, i) => i !== at && i !== at + 1);
  if (!isRole(role) || rest.length !== 1 || !rest[0].includes("@")) return { error: USAGE };
  return { role, email: rest[0] };
}

async function main(): Promise<number> {
  const args = parseCreateArgs(process.argv.slice(2));
  if ("error" in args) {
    console.error(args.error);
    return 1;
  }
  // In a terminal, typed characters are echoed through this stream, which drops them while a password
  // is being typed. Lines are read through the iterator, which keeps lines that arrive together.
  let muted = false;
  const echo = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const lines = createInterface({ input: process.stdin, output: echo, terminal: Boolean(process.stdin.isTTY) });
  const next = lines[Symbol.asyncIterator]();
  const ask = async (question: string, hidden = false): Promise<string> => {
    process.stdout.write(question);
    muted = hidden;
    const { value, done } = await next.next();
    muted = false;
    if (hidden || !process.stdin.isTTY) process.stdout.write("\n");
    if (done) throw new Error("No answer was typed.");
    return value;
  };
  try {
    const name = (await ask("Name: ")).trim();
    const password = await ask(`Password (at least ${MIN_PASSWORD} characters): `, true);
    const again = await ask("Password again: ", true);
    if (!name) throw new Error("A name is needed.");
    if (password !== again) throw new Error("The two passwords are different.");
    await getAuth().api.createUser({ body: { email: args.email, password, name, role: args.role } });
    console.log(`Created ${args.email} as ${ROLES.find((r) => r.id === args.role)?.label}.`);
    return 0;
  } catch (error) {
    console.error((error as { body?: { message?: string } }).body?.message ?? (error as Error).message);
    return 1;
  } finally {
    lines.close();
    await closeDb();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
