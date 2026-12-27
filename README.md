# StoneRM

StoneRM is Metropolis Monuments' CRM and monument design app (the repository is `StoneCRM` on GitHub).
A written brief becomes a spec (JSON), and the spec becomes a SketchUp model that matches the
drawing to the millimetre.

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

Beside the kit's sessions, the CRM pages now read the app's database (real records, step 1: tables and
reading; design: `docs/superpowers/specs/2026-12-26-real-records-design.md`). Nothing can be changed
from those pages yet; that is what the next steps add.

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
  db-migrate.ts          runs the committed migrations (npm run db:migrate)
  db-demo.ts             fills the database with the practice records, or clears it (npm run db:demo)
  db-seed.ts             this Mac's test accounts and practice records (npm run db:seed)
  demo/                  the invented records (sample*.ts) and fill.ts, which writes them into the tables;
                         nothing under web/ imports them
rules/                   cemetery rules as data, with their own JSON Schema
library/                 reusable SketchUp parts (later)
sketchup-extension/      Ruby builder (sessions 3 and 4)
web/                     Next.js app (session 6 onward), with a menu down the left on every page
  app/                   the editor (/), its 3D view (three.js) and Build action, the app menu
  app/dashboard/         the start dashboard (/dashboard), one per role
  app/login/             the sign-in page (/login), the only page shown without a session
  app/users/             the owner's page for staff accounts (/users)
  app/api/auth/          the sign-in API (better-auth); app/api/health/ answers "ok" for Coolify
  proxy.ts               sends a visitor without a session cookie to /login (the API answers 401)
  app/library/           the Library page (/library), a placeholder for the finished jobs
  app/jobs/ … app/reports/ the business pages (Jobs, Clients, Installations, Designs, Payments, Permits,
                         Cemeteries, Containers, Stock, Suppliers, Reports): read the database, change nothing yet
  app/sample-shell.tsx   the header, figures and table cards those pages share
  app/janus/             the Janus chat page (/janus)
  app/api/janus/chat/    the route the chat page posts to; it passes messages to the app's Janus
  components/ui/         shadcn/ui components (style base-maia, Tailwind CSS 4)
  hooks/                 shadcn's phone-width hook, used by the menu
  lib/                   form edits, the 3D scene, the queue writer, spec file listing, the menu
  lib/janus/             the chat route's logic, Janus's instructions, the picture rule, chat history
  lib/crm/               the dashboard rules for each role, each business page's rows (pages.ts),
                         the six design steps; load.ts reads the database into the pages' shapes,
                         records.ts holds those shapes, ids.ts the J-, C-, L-, S- and F- ids
  lib/auth/              logins and roles: who may use what, the page and route guard, the Users logic
  lib/db/                the database tables (Drizzle): sign-in in auth-schema.ts, the CRM's records in
                         crm-schema.ts, both exported by schema.ts; the committed migrations, the local
                         test accounts
tests/                   test suite; tests/briefs holds the five briefs and what each must produce
  stand-in-janus.ts      a fake Janus for tests and browser checks (never the real one)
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
npm run db:migrate
npm run db:seed
npm run db:demo
npm run db:demo -- --clear
npm run user:create -- --role owner <email>
```

`spec-from-brief` uses the API when `ANTHROPIC_API_KEY` is set, otherwise the signed-in
`claude` CLI (`--via api` or `--via claude-code` picks one). The API path turns on server-side
fallbacks: if a safety classifier declines, the API retries on a fallback model.
`npm run web` starts the app at http://localhost:3007. Every page needs a sign-in (see Logins);
the menu down the left shows the pages your role may open. In the editor, pick a spec (the reference jobs, the
past jobs, or anything `npm run test:briefs` drafted), change a size, and the view redraws and the checks
re-run. Build is enabled once the spec has no problems.

## Logins

Staff sign in with an email and password the owner gives them; there is no sign-up. Each account has one
of five roles, and the role decides the pages and actions it may use (`web/lib/auth/roles.ts`):

| | Owner | Office | Drafter | Site | Production |
| --- | --- | --- | --- | --- | --- |
| Dashboard | yes | yes | yes | yes | yes |
| Editor, Library, Janus | yes | yes | yes | no | no |
| Build (send to SketchUp) | yes | no | yes | no | no |
| Users, and "Viewing as" on the dashboard | yes | no | no | no | no |

On `/users` the owner adds people, changes roles, sets new passwords, and turns accounts off and on.
Nobody can turn off their own account, and there is always an active owner. A turned-off account is
signed out at once, and so is anyone the owner sets a new password for. After 5 wrong passwords for one
email in 15 minutes, sign-in refuses that email until the 15 minutes pass (or the app restarts).

**On the dev Mac**, the app uses the Homebrew Postgres 16 database `monument`:

```bash
createdb monument
npm run db:migrate
npm run db:seed
```

`db:seed` makes one test account per role (`owner@monument.test`, `office@monument.test`, and so on; the
password is `SEED_PASSWORD` in `web/lib/db/local.ts`), and fills in the practice records when the database
has no jobs. It refuses any database but this Mac's.

**Going live.** Coolify deploys main, and the app needs these three things in Coolify to start:

1. A Postgres database for the app.
2. The settings in `.env.example`: `DATABASE_URL`, `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) and
   `BETTER_AUTH_URL` (`https://stonecrm.aispona.com`).
3. If the app has a health check, its path set to `/api/health`.

The container runs the migrations each time it starts. After the first deploy, open Coolify's terminal for
the app and make the first owner (it asks for the name and password):

```bash
npm run user:create -- --role owner <email>
```

The owner then adds everyone else on `/users`.

**Deploying real records, step 1.** In this order:

1. Confirm Coolify backs up the app's Postgres.
2. Merge into main and push. The container applies the new migration when it starts.
3. Run `npm run db:demo` once in Coolify's terminal for the app.

**The person's menu and Settings.** The round badge at the top right of every page opens the signed-in
person's menu: who they are, Settings and Sign out. On `/settings` each person changes their own name and
password (changing the password signs their other devices out). The owner also sees there whether sign-in
links by email are on. Only the owner changes an email or a role, on Users.

**Sign-in links by email.** The sign-in page offers "Email me a sign-in link" once the app can send mail:
`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` in Coolify (`.env.example` has the values;
`SMTP_PASS` is an app password made in the mail server's panel). Without all of them the page offers passwords
only. A link goes only to an account that exists and is turned on, works once and for 15 minutes, and never
makes an account. One email can ask for three links in 15 minutes. The page answers the same whether or not
the email has an account. It is also how someone who forgot their password gets in; the owner can then set a
new one on Users.

**A forgotten password, new accounts and notices.** With mail set up, the sign-in page also has "Forgot your
password?": it mails a link (once, 60 minutes) to `/reset-password`, where the person chooses a new one; that
signs every device out. A person the owner adds on Users gets an email that the account is ready, without the
password. Any password change (in Settings, by the owner, by a reset link) is reported to the person by email.
Without the mail settings none of this sends and the pages say so.

**The account log.** Sign-ins, refused tries, links asked for, accounts added, turned off or changed, and
password changes are written as one JSON line each to the server's output (`"log":"account"`), which Coolify
shows under the app's logs. No password, link or token is ever written.

## Practice records

The app comes with invented records to try it on: clients, leads, jobs with their payments and notes,
containers, stock and suppliers, with history, all dated from the day they are filled in. No real client
is in them.

- **After the first deploy of this change every CRM page is empty** until you run `npm run db:demo` once
  in Coolify's terminal for the app. Later deploys keep the records: a deploy only applies new migrations.
- `npm run db:demo` fills the database. It refuses a database that already has jobs.
- `npm run db:demo -- --clear` removes **every** record and all history, not only the practice ones, and
  keeps only the accounts. It asks you to type `clear` first. There is no undo.

On the dev Mac, `npm run db:seed` runs the same fill.

## Janus chat

The Janus page (`/janus`) talks to the app's own Janus, never the owner's personal one. The
browser posts to `/api/janus/chat`, and the server passes the message on with the app's
instructions (`web/lib/janus/instructions.md`) and streams the reply back. Two settings, read
only on the server (put them in `web/.env.local` for `npm run web`):

| Setting | What |
| --- | --- |
| `JANUS_URL` | The app's Janus. Default `http://127.0.0.1:8643`. |
| `JANUS_API_KEY` | Its API key. Without it the chat page says Janus isn't set up, and the rest of the app works as usual. |

A message can carry one picture: png, jpg or webp, up to 10 MB. The conversation is kept in the
browser, text only. For now Janus can talk and look at pictures, but can't read or change jobs.
To try the page without a Janus, run the stand-in (`npx tsx tests/stand-in-janus.ts 8699`) and set
`JANUS_URL=http://127.0.0.1:8699` and any `JANUS_API_KEY`.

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
