# CRM step 1: database, logins and roles — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every page and route of the app sits behind a staff login. The owner manages accounts on `/users`,
and each person's role decides what they can open. The dashboard still shows the sample jobs.

**Architecture:** The app gets a Postgres database through Drizzle, with migrations committed under
`web/lib/db/migrations`. better-auth handles email-and-password sign-in, sessions and its admin plugin
(roles, deactivation by ban, server-side user creation).

Access is checked in three layers:
1. `web/proxy.ts` (Next 16's renamed middleware) checks only whether a session cookie is present.
2. Every page, route and server action calls a guard in `web/lib/auth/guard.ts`, which reads the real session.
3. A test walks the app folder to make sure none is missed.

**Tech Stack:** Next.js 16.4 (Turbopack), React 19, TypeScript 7, better-auth 1.7.29, drizzle-orm 0.45.4,
drizzle-kit 0.31.11, pg 8.23 (server), @electric-sql/pglite 0.6.1 (tests), vitest 5, shadcn/ui (base-nova).

**Spec:** `docs/superpowers/specs/2026-11-30-crm-design.md` (approved; this plan is its step 1).

## Global Constraints

- Branch `crm-step1`. It is not merged into main until the owner says Postgres and the three settings exist in
  Coolify (spec, "Going live"). Push or merge only when the user asks.
- **No public pages or routes.** Nothing answers without a session except:
  - `/login`
  - `/api/auth/*` (the sign-in API)
  - `/api/health`, which answers `ok` and nothing else
- No public sign-up (`emailAndPassword.disableSignUp: true`). Nothing is deleted: a user is deactivated (banned),
  never removed. The admin plugin's `delete` and `impersonate` permissions are not granted to any role.
- Nothing connects to the database or reads `BETTER_AUTH_SECRET` when a module is imported. The Docker build
  runs `npm test` and `next build` with neither present.
- Server settings: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`. Without `DATABASE_URL`, and only
  when `NODE_ENV` is not `production`, the app uses `postgres://localhost:5432/monument` (Homebrew Postgres 16
  on the dev Mac).
- Roles are the five ids in `web/lib/crm/dashboard.ts` (`owner`, `office`, `drafter`, `site`, `production`).
  The `ROLES` labels there are the labels shown everywhere.
- Who uses what (spec table):

  | Use | Roles |
  | --- | --- |
  | dashboard | all five |
  | editor and library | owner, office, drafter |
  | janus | owner, office, drafter |
  | build | owner, drafter |
  | users | owner |
  | switch-role ("Viewing as") | owner |

- Passwords are at least 12 characters (`minPasswordLength: 12`).
- No real client data anywhere. Seed and test users use `@monument.test` addresses.
- **UI and project conventions** (CLAUDE.md):
  - shadcn/ui for every control; add components with `npx shadcn@latest add <name> -y` from the repo root,
    then fix any `from "cn"` import to `@/lib/utils` and `npm uninstall cn`.
  - Light only; container queries, not media queries.
  - Web code imports lib files by relative `.ts` paths, as the existing pages do.
- Commit after each task; commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A deactivated person still holding a session cookie** must be signed out on their next request, not when
   the cookie expires (Task 2 test).
2. **The owner deactivating themselves, or demoting or deactivating the last active owner,** is refused, so
   the company can't lock itself out (Task 5 test).
3. **Importing the db or auth modules with no `DATABASE_URL` or secret** must not throw, or the Docker build
   breaks (Task 2 test, Task 6 build check).
4. **An email typed in a different case** at sign-in (`Owner@Monument.test`) finds the same account (Task 2
   test).
5. **The `next` address after sign-in** only ever goes to a path on this site (`//evil.example`,
   `/\evil.example`, `https://…` fall back to `/dashboard`) (Task 4 test).

---

### Task 1: Database and migrations

**Files:**
- Create: `web/lib/db/schema.ts`, `web/lib/db/index.ts`, `web/lib/db/migrations/` (generated),
  `drizzle.config.ts`, `scripts/db-migrate.ts`, `tests/helpers/test-db.ts`
- Modify: `package.json` (deps and scripts)
- Test: `tests/db.test.ts`

**Interfaces:**
- Produces: `schema` (tables `user`, `session`, `account`, `verification`); `type Database` (a Drizzle Postgres
  database, satisfied by both `drizzle-orm/node-postgres` and `drizzle-orm/pglite`); `getDb(): Database` (lazy,
  one pool per process); `databaseUrl(): string`; `testDb(): Promise<Database>` (fresh PGlite, migrated).

- [ ] **Step 1: Install.**
  - `npm install better-auth@1.7.29 drizzle-orm@0.45.4 pg@8.23.1`
  - `npm install -D drizzle-kit@0.31.11 @electric-sql/pglite@0.6.1 @types/pg`
  - Add scripts: `"db:generate": "drizzle-kit generate"` and `"db:migrate": "tsx scripts/db-migrate.ts"`.
- [ ] **Step 2: Write the failing test `tests/db.test.ts`.**
  - "applies every migration to an empty database": `testDb()` resolves, and selecting from each table returns
    `[]`.
  - "has the columns better-auth and its admin plugin need": the `user` table has these columns (from
    `information_schema.columns`): `id, name, email, email_verified, image, created_at, updated_at, role,
    banned, ban_reason, ban_expires`; `session` has `impersonated_by`.
  - "reads no settings on import": importing `web/lib/db/index.ts` with `DATABASE_URL` unset does not throw.
- [ ] **Step 3: Run `npx vitest run tests/db.test.ts`.** Expected: FAIL (module not found).
- [ ] **Step 4: Write `schema.ts`.**
  - The four tables with the fields better-auth 1.7 expects:
    - user: name, email (unique), emailVerified, image?, createdAt, updatedAt
    - session: expiresAt, token (unique), createdAt, updatedAt, ipAddress?, userAgent?, userId → user
    - account: accountId, providerId, userId → user, accessToken?, refreshToken?, idToken?,
      accessTokenExpiresAt?, refreshTokenExpiresAt?, scope?, password?, createdAt, updatedAt
    - verification: identifier, value, expiresAt, createdAt, updatedAt
  - Plus the admin plugin's user fields role?, banned?, banReason?, banExpires? and session field impersonatedBy?.
  - `id` is a text primary key; columns are snake_case.
  - Foreign keys `on delete restrict` (nothing is deleted).
- [ ] **Step 5: Write `drizzle.config.ts` and generate the migration.**
  - Config: dialect `postgresql`, schema `web/lib/db/schema.ts`, out `web/lib/db/migrations`.
  - Run `npm run db:generate` and commit what it writes.
- [ ] **Step 6: Write `web/lib/db/index.ts`, `testDb()` and `scripts/db-migrate.ts`.**
  - `index.ts`: `databaseUrl()` follows the Global Constraints rule and throws in production without
    `DATABASE_URL`; `getDb()` builds the pool on first call.
  - `testDb()`: a new `PGlite()` with `drizzle-orm/pglite/migrator`.
  - `db-migrate.ts`: `drizzle-orm/node-postgres/migrator`; prints `migrations applied` and exits 0.
- [ ] **Step 7: Run the test.** `npx vitest run tests/db.test.ts`. Expected: PASS.
- [ ] **Step 8: Apply locally.** Run `createdb monument` (once), then `npm run db:migrate`. Expected: `migrations
  applied`. Run it again: still exits 0.
- [ ] **Step 9: Commit** ("Step 1: database and migrations").

### Task 2: Login library and roles

**Files:**
- Create: `web/lib/auth/roles.ts`, `web/lib/auth/auth.ts`, `web/lib/auth/server.ts`
- Test: `tests/auth.test.ts`, `tests/roles.test.ts`

**Interfaces:**
- Consumes: `Database`, `getDb()`, `testDb()` (Task 1); `Role`, `ROLES` from `web/lib/crm/dashboard.ts`.
- Produces:
  - `roles.ts`:
    - `type Use = "dashboard" | "editor" | "library" | "janus" | "build" | "users" | "switch-role"`
    - `can(role: unknown, use: Use): boolean`
    - `isRole(value: unknown): value is Role`
  - `auth.ts`:
    - `createAuth(db: Database, settings: { secret?: string; baseURL?: string }): Auth`
    - `type Auth = ReturnType<typeof createAuth>`
  - `server.ts`: `getAuth(): Auth`, a lazy singleton over `getDb()` and the env settings.

- [ ] **Step 1: Write `tests/roles.test.ts`.**
  - For every `Use` and every role, `can` matches the Global Constraints table exactly (written out as a
    table in the test).
  - `can("user", "dashboard")`, `can(undefined, "dashboard")` and `can("Owner", "users")` are all `false`.
- [ ] **Step 2: Write `tests/auth.test.ts`** against `createAuth(await testDb(), { secret: "test-secret-0123456789abcdef0123456789", baseURL: "http://localhost:3007" })`:
  - "refuses public sign-up": `auth.api.signUpEmail` with a new address throws.
  - "lets the server create an owner, who can sign in": `auth.api.createUser({ body: { email: "owner@monument.test", password: "owner-pass-123", name: "Olga", role: "owner" } })`.
    Then `signInEmail` (`asResponse: true`) returns 200, and `getSession` with its cookie gives
    `user.role === "owner"`.
  - "finds the account whatever the email's case": sign in as `Owner@Monument.test`, which succeeds.
  - "refuses an unknown role": `createUser` with `role: "admin"` throws.
  - "signs a deactivated person out at once":
    1. Create and sign in an `office` user.
    2. The owner calls `banUser` with the owner's session headers.
    3. `getSession` with the office user's old cookie returns `null`.
    4. `signInEmail` for that user fails.
  - "keeps admin calls for the owner": an `office` user's headers on `createUser` throw FORBIDDEN, and so do
    `banUser`, `setRole`, `removeUser` and `impersonateUser`. The owner's headers on `removeUser` and
    `impersonateUser` also throw.
  - "rejects passwords under 12 characters": `createUser` with `"short-pass1"` throws.
  - "reads no settings on import": importing `web/lib/auth/server.ts` with no env does not throw.
- [ ] **Step 3: Run `npx vitest run tests/roles.test.ts tests/auth.test.ts`.** Expected: FAIL (modules missing).
- [ ] **Step 4: Write `roles.ts` and `auth.ts`.**
  - `roles.ts`: the table as data.
  - `auth.ts`:
    - `betterAuth` with `drizzleAdapter(db, { provider: "pg", schema })` and
      `emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 }`.
    - Plugins: `nextCookies()` (last), and
      `admin({ ac: defaultAc, roles, adminRoles: ["owner"], defaultRole: "drafter" })`.
    - `roles` maps each of the five role ids to a `defaultAc.newRole`:
      - owner gets `user: ["create", "list", "set-role", "ban", "set-password", "get", "update"]` and
        `session: ["list", "revoke"]`
      - the other four get empty lists
    - Imports come from `better-auth/plugins/admin/access`.
    - If the "keeps admin calls for the owner" test shows `adminRoles` granting the owner `delete` or
      `impersonate` anyway, drop `adminRoles` and rely on the role statements; ledger it as a ruling.
  - `server.ts`: `getAuth()` builds on first call from `getDb()`, `BETTER_AUTH_SECRET` and
    `BETTER_AUTH_URL`.
- [ ] **Step 5: Run the two tests.** Expected: PASS. Then run `npm test`: everything passes.
- [ ] **Step 6: Commit** ("Step 1: login library and roles").

### Task 3: Every page and route behind login

**Files:**
- Create:
  - `web/lib/auth/gate.ts`, `web/lib/auth/guard.ts`, `web/proxy.ts`
  - `web/app/api/auth/[...all]/route.ts`, `web/app/api/health/route.ts`
- Modify: `web/app/page.tsx`, `web/app/editor.tsx` (prop `canBuild`), `web/app/actions.ts`,
  `web/app/library/page.tsx`, `web/app/janus/page.tsx`, `web/app/api/janus/chat/route.ts`,
  `web/app/dashboard/page.tsx`
- Test: `tests/gate.test.ts`, `tests/guarded.test.ts`

**Interfaces:**
- Consumes: `getAuth()` (Task 2); `can`, `isRole`, `Use` (Task 2).
- Produces:
  - `gate.ts`:
    - `gate(pathname: string, hasSessionCookie: boolean): "pass" | "login" | "unauthorized"`
    - `PUBLIC_PATHS`
  - `guard.ts`:
    - `type AppUser = { id: string; name: string; email: string; role: Role }`
    - `getUser(): Promise<AppUser | null>`, wrapped in React `cache`. It returns `null` without a session
      or when the role is unknown.
    - `requirePage(use: Use): Promise<AppUser>`. Without a user it redirects to `/login` (a server component
      doesn't know its own address; the proxy adds `next` for visitors with no cookie at all). When the role
      may not use the page it redirects to `/dashboard`.
    - `allow(use: Use): Promise<{ ok: true; user: AppUser } | { ok: false; status: 401 | 403 }>`, for routes
      and actions.

- [ ] **Step 1: Write `tests/gate.test.ts`.**
  - Without a cookie:
    - `/`, `/dashboard`, `/users` and `/library/x` give `"login"`
    - `/api/janus/chat` gives `"unauthorized"`
    - `/login`, `/api/auth/sign-in/email` and `/api/health` give `"pass"`
    - `/loginx` and `/api/healthz` give `"login"` and `"unauthorized"`
  - With a cookie, every path gives `"pass"`.
- [ ] **Step 2: Write `tests/guarded.test.ts`** ("every page, route and server action checks the session").
  - Walk `web/app` for every `page.tsx`, every `route.ts`, and every `.ts`/`.tsx` whose first statement is
    `"use server"`.
  - Each file's text must contain `requirePage(` or `allow(`, unless its path relative to `web/app` is in the
    test's public list: `login/page.tsx`, `login/actions.ts`, `api/auth/[...all]/route.ts`,
    `api/health/route.ts`.
  - The list must also name only files that exist.
- [ ] **Step 3: Run both tests.** Expected: FAIL (gate missing; `page.tsx` and the others unguarded).
- [ ] **Step 4: Write `gate.ts`, `guard.ts` and `proxy.ts`.**
  - `proxy.ts` uses `getSessionCookie(request)` from `better-auth/cookies` and `gate`:
    - `"login"` redirects to `/login?next=` plus the path and query
    - `"unauthorized"` returns 401 JSON `{ "error": "Sign in first." }`
  - Its matcher skips `/_next/` and files with an extension.
- [ ] **Step 5: Add the two routes.**
  - `api/auth/[...all]/route.ts` exports `GET` and `POST` that call `toNextJsHandler(getAuth())` when a request
    arrives, not at import.
  - `api/health/route.ts`: `GET` returns `new Response("ok")`.
- [ ] **Step 6: Guard what exists.**
  - Pages:
    - editor `/`: `requirePage("editor")`, and passes `canBuild={can(user.role, "build")}`
    - library: `requirePage("library")`
    - janus: `requirePage("janus")`
    - dashboard: `requirePage("dashboard")`
  - Chat route: `allow("janus")`; 401 `"Sign in first."`, 403 `"Your role can't use Janus."`.
  - `queueBuild`: `allow("build")`; when refused it returns
    `{ ok: false, messages: ["Only the owner and the drafter can send a design to SketchUp."] }`.
  - The editor hides its Build button when `canBuild` is false.
- [ ] **Step 7: Run the tests.** `npx vitest run tests/gate.test.ts tests/guarded.test.ts`, then `npm test` and
  `npm run typecheck`. Expected: all pass.
- [ ] **Step 8: Commit** ("Step 1: every page and route behind login").

### Task 4: Sign-in page, sign out, menu by role

**Files:**
- Create: `web/app/login/page.tsx`, `web/app/login/login-form.tsx`, `web/app/login/actions.ts`,
  `web/app/sign-out.ts`
- Modify: `web/app/layout.tsx`, `web/app/app-menu.tsx`, `web/lib/menu.ts`, `web/app/dashboard/page.tsx`,
  `web/app/dashboard/dashboard-view.tsx`
- Test: `tests/login.test.ts`, `tests/menu.test.ts`

**Interfaces:**
- Consumes: `getUser`, `requirePage`, `allow` (Task 3); `can` (Task 2); `getAuth` (Task 2).
- Produces:
  - `safeNext(value: unknown): string` in `web/lib/auth/gate.ts`
  - `signIn(state, form: FormData): Promise<{ error: string } | never>` (redirects on success)
  - `signOut(): Promise<never>` in `web/app/sign-out.ts` (`"use server"`, calls `allow("dashboard")`)
  - `MENU_ITEMS` entries gain `use: Use`, plus `menuFor(role: Role): MenuItem[]`

- [ ] **Step 1: Write the tests.**
  - `tests/login.test.ts`:
    - `safeNext` returns `"/dashboard"` for `undefined`, `""`, `"dashboard"`, `"//evil.example"`,
      `"/\\evil.example"`, `"https://evil.example"`, `"/login"` and `"/login?next=/x"`.
    - It returns its input for `"/janus"` and `"/?spec=karaolis"`.
  - `tests/menu.test.ts`:
    - `MENU_ITEMS` stays Dashboard, Editor, Library, Janus, each with its `use`; every page exists.
    - `menuFor("owner")`, `menuFor("office")` and `menuFor("drafter")` give all four.
    - `menuFor("site")` and `menuFor("production")` give Dashboard only.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Write `safeNext` and the menu changes.**
  - `safeNext` accepts only a string starting with a single `/`, with no backslash, and not `/login`.
  - The menu changes are in `menu.ts` and `app-menu.tsx`. The menu footer shows the person's name and role
    label, and a Sign out button in a `<form action={signOut}>`.
- [ ] **Step 4: Sign in and sign out.**
  - `signIn` calls `getAuth().api.signInEmail({ body: { email, password }, headers: await headers() })`.
    `nextCookies` sets the cookie.
  - Error messages:
    - Wrong email or password: `"Email or password is wrong."`
    - Banned: `"This account is turned off. Ask the owner."`
  - On success it redirects to `safeNext(form.get("next"))`.
  - `/login`:
    - A shadcn `Card` with email, password and a `Sign in` button, using `useActionState`.
    - It shows no menu.
    - A signed-in visitor is redirected to `/dashboard`.
  - `layout.tsx` renders the sidebar and menu only when `getUser()` returns someone; otherwise it renders
    `children` alone.
- [ ] **Step 5: Role on the dashboard.**
  - `dashboard/page.tsx` passes `role={user.role}` and `canSwitch={can(user.role, "switch-role")}`.
  - `DashboardView` starts on that role, shows "Viewing as" only when `canSwitch`, and drops its
    `localStorage` memory.
  - The intro line becomes: "{label}: what needs your attention today. These are made-up jobs until the job
    records arrive."
- [ ] **Step 6: Run the tests.** `npx vitest run tests/login.test.ts tests/menu.test.ts`, then `npm test` and
  `npm run typecheck`. Expected: all pass.
- [ ] **Step 7: Commit** ("Step 1: sign-in page, sign out, menu by role").

### Task 5: The Users page

**Files:**
- Create: `web/lib/auth/users.ts`, `web/app/users/page.tsx`, `web/app/users/users-view.tsx`,
  `web/app/users/actions.ts`
- Modify: `web/lib/menu.ts` and `web/app/app-menu.tsx` (Users item, `UserCog` icon)
- Test: `tests/users.test.ts`, `tests/menu.test.ts`

**Interfaces:**
- Consumes: `Auth`, `createAuth`, `testDb` (Tasks 1–2); `allow`, `requirePage` (Task 3).
- Produces, in `users.ts` (all take the acting owner's request headers, so the admin plugin checks again):
  - `type StaffMember = { id: string; name: string; email: string; role: Role; active: boolean }`
  - `listStaff(auth: Auth, headers: Headers): Promise<StaffMember[]>`, sorted by name
  - `addStaff(auth: Auth, headers: Headers, input: { name: string; email: string; role: Role; password: string }): Promise<Result>`
  - `changeRole(auth, headers, actorId: string, userId: string, role: Role): Promise<Result>`
  - `setActive(auth, headers, actorId: string, userId: string, active: boolean): Promise<Result>`
  - `setPassword(auth, headers, userId: string, password: string): Promise<Result>`
  - `type Result = { ok: true } | { ok: false; error: string }`

- [ ] **Step 1: Write `tests/users.test.ts`** with PGlite, an owner "Olga" and an office user "Ana":
  - "adds a person who can then sign in": `addStaff` for a drafter, then `signInEmail` succeeds.
  - "refuses a duplicate email": `{ ok: false, error: "Someone already uses that email." }`
  - "refuses to turn off your own account": `setActive(…, olga.id, olga.id, false)` gives
    `"You can't turn off your own account."`
  - "keeps one active owner": with Olga the only owner, `changeRole(…, olga.id, olga.id, "office")` gives
    `"There must always be an active owner."`. With a second owner added, Olga can demote that owner.
  - "turns an account off and on": `setActive(false)` stops Ana signing in; `setActive(true)` lets her in again.
  - "is refused for anyone but the owner": every function called with Ana's headers returns `ok: false`.
  - In `tests/menu.test.ts`: `MENU_ITEMS` gains Users (`/users`, use `users`) last; `menuFor("owner")` gives all
    five, and no other role gets Users.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Write `users.ts`.**
  - It calls the admin plugin: `listUsers`, `createUser`, `setRole`, `banUser` / `unbanUser`, `setUserPassword`.
  - It maps the plugin's errors to the messages above, plus `"Passwords need at least 12 characters."`.
  - The last-owner check counts active owners before demoting or turning off an owner.
- [ ] **Step 4: Write the page.**
  - `users/page.tsx` calls `requirePage("users")` and shows a shadcn `Table` with Name, Email, Role and Status
    (`Badge` Active / Turned off).
  - Each row has a role `NativeSelect`, a Turn off / Turn on button, and a Set password button opening a `Dialog`.
  - An "Add a person" `Card` form collects name, email, role and password.
  - Each server action in `actions.ts` calls `allow("users")` first.
  - Add `dialog` with the shadcn CLI if it isn't present, and check its `cn` import.
- [ ] **Step 5: Run the tests.** `npx vitest run tests/users.test.ts tests/menu.test.ts`, then `npm test` and
  `npm run typecheck`. Expected: all pass, including the menu test.
- [ ] **Step 6: Commit** ("Step 1: the Users page").

### Task 6: Commands, deploy, docs, browser check

**Files:**
- Create: `scripts/user-create.ts`, `scripts/db-seed.ts`, `web/lib/db/local.ts`, `.env.example`
- Modify: `package.json` (scripts `user:create`, `db:seed`), `Dockerfile`, `README.md`, `CLAUDE.md`
- Test: `tests/commands.test.ts`

**Interfaces:**
- Consumes: `getAuth`, `createAuth`, `getDb`, `databaseUrl` (Tasks 1–2).
- Produces:
  - `isLocalDatabase(url: string): boolean` (host `localhost`, `127.0.0.1` or `::1`)
  - `parseCreateArgs(argv: string[]): { role: Role; email: string } | { error: string }`
  - `SEED_USERS`: five `{ name, email: "<role>@monument.test", role }` entries
  - `SEED_PASSWORD = "monument-dev-pass"`

- [ ] **Step 1: Write `tests/commands.test.ts`.**
  - `isLocalDatabase`:
    - `true` for `postgres://localhost:5432/monument` and `postgres://u:p@127.0.0.1/monument`
    - `false` for `postgres://db.internal:5432/monument` and `postgres://localhost.evil.example/x`
  - `parseCreateArgs(["--role", "owner", "a@b.test"])` gives `{ role: "owner", email: "a@b.test" }`.
  - These give an error message:
    - `["--role", "boss", "a@b.test"]`
    - `["a@b.test"]`
    - `["--role", "owner"]`
  - `SEED_USERS` covers all five roles, and every email ends with `@monument.test`.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Write the two scripts.**
  - `user-create.ts`:
    - Asks for the person's name, then the password twice with echo off (`readline`, output muted while
      typing). The password is never accepted as an argument.
    - Calls `getAuth().api.createUser` without headers (server-side).
    - Prints `Created <email> as <role label>.`
  - `db-seed.ts`:
    - Exits 1 with `db:seed only runs against this Mac's database.` unless `isLocalDatabase(databaseUrl())`.
    - Creates each `SEED_USERS` entry, skipping existing ones.
  - Add the npm scripts.
- [ ] **Step 4: Deploy files.**
  - Dockerfile `CMD`: `["sh", "-c", "npm run db:migrate && exec npm run web:start -- --hostname 0.0.0.0"]`.
  - `.env.example` lists the three settings with comments, and no values.
  - README:
    - Add `web/lib/db/`, `web/lib/auth/`, `app/login/` and `app/users/` to the file list.
    - Add a "Logins" section covering local setup (`createdb monument`, `npm run db:migrate`,
      `npm run db:seed`) and going live (spec "Going live", plus the `user:create` command).
  - CLAUDE.md "Project notes (added with CRM step 1)": every new page, route or server action calls
    `requirePage` or `allow`, and `tests/guarded.test.ts` checks; also the db commands and the no-real-data
    rule for seeds.
- [ ] **Step 5: Run the full checks.**
  - `npm test`, `npm run typecheck`, and `npm run validate -- spec/reference/*.json spec/jobs/*.json`.
  - Then `env -u DATABASE_URL -u BETTER_AUTH_SECRET NODE_ENV=production npm run web:build`.
  - Expected: all pass; the build needs no database.
- [ ] **Step 6: Browser check** with `npm run db:migrate && npm run db:seed` and the `monument-preview` server.
  1. Signed out, `/`, `/dashboard` and `/users` land on `/login`.
  2. `POST /api/janus/chat` gives 401; `/api/health` gives `ok`.
  3. Sign in as each `<role>@monument.test`. Each sees the menu from Task 4 and their own dashboard; only the
     owner has "Viewing as" and Users.
  4. Typing `/users` as office lands on `/dashboard`.
  5. As owner, add a person, turn them off, and confirm they can't sign in.
  6. Sign out returns to `/login`.
- [ ] **Step 7: Commit** ("Step 1: commands, deploy and docs").

## After the last task

Whole-branch review (executing-plans "Final Review"), then stop. The branch is merged into main only after
the owner confirms Coolify has Postgres, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and (if
used) a health check on `/api/health`.
