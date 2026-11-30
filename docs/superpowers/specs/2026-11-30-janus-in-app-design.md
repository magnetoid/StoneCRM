# Janus inside the monument app: design

Date: 2026-11-30. Status: for the owner's approval.

## Intent

The owner wants Janus to work alongside people inside the web app. Janus should see everything
the app holds and use every feature the app has, through a chat that opens in its own browser
window. The main case: someone attaches a generated concept picture of a monument, and Janus
drafts the spec, checks it, saves it and sends it to build. The person then downloads the
SketchUp file from the same window.

Janus is an addition, not a requirement. The whole flow works in the app without Janus: a
person can start a job from a picture and a description, save it, change it, build it and
download the SketchUp file. Janus does the same things through the same app functions, from the
chat. If Janus isn't set up or isn't running, nothing else in the app changes.

The app's screens also move onto shadcn/ui, so the editor and the chat share one component set.

The kit lists "Janus as the main chat" as work for after the initial test. The owner chose to do
it now. The SketchUp builder (sessions 3 and 4) still doesn't exist, so in this design a build
stops at the queue until a SketchUp machine picks it up.

## Decided by the owner

- The flow works without Janus. Janus is an addition that uses the same app features.
- Janus works inside the app, in the browser. People never use it as a separate program.
- Janus can reach all of the app's data and every feature.
- Janus acts right away when someone asks in the chat. There is no approval step.
- The chat opens in its own window, next to the editor.
- The SketchUp file can be downloaded from the chat.
- The UI uses shadcn/ui.
- Of three approaches, Janus uses the app's own tools through a door the app owns (see Approaches).
- The app gets a Janus of its own, with only the app's tools. The owner's personal Janus is not
  changed.

## Goals

1. The editor rebuilt on shadcn/ui, with no change in behaviour.
2. A store for saved jobs. Each one keeps its versions and a log of who changed what.
3. The full flow in the app, without Janus:
   - a New job screen: a picture and/or a description, plus an optional cemetery and section,
     drafted into a saved job
   - Save and Undo in the editor
   - after Build, the build's status and a Download SketchUp file button
4. A door for Janus that lets it use every app feature: read, draft, change, check, save, build,
   follow the build and get the file.
5. A chat window. You can attach pictures in it, it shows the jobs Janus touched as cards, and it
   downloads the SketchUp file.
6. The editor and the chat window stay in step. When Janus changes the job that is open in the
   editor, the editor shows it.
7. A written hand-off for the SketchUp side: where finished files go, so sessions 3 and 4 can
   write them there.

## Non-goals

- Janus making pictures. That is the kit's "concept and final renderings" step, which comes later.
- The SketchUp builder and the watcher (sessions 3 and 4). This design only defines what they
  hand back.
- Company login, roles, or a database. Files remain the store, as they are today.
- Work Janus starts on its own, such as routines or schedules. If added later, it needs an
  approval step.
- Deleting jobs, versions or builds. Janus gets no delete tool. People get none in this piece
  either.

## Anti-goals

These are failures even if everything else works:

- Janus sets a dimension in any way other than through an app tool. The spec is the only source
  of dimensions (CLAUDE.md). A number Janus changes behaves exactly like a number changed in
  the form.
- Janus reads or writes the app's files directly, or goes around the door.
- Any part of the flow needs Janus to work.
- A spec with problems reaches the build queue.
- The chat presents Janus as an outside service. It is part of the app.
- Janus's key or the door's token reaches the browser.

## Constraints

- **CLAUDE.md applies.**
  - Millimetres throughout.
  - The spec JSON is the only source of dimensions.
  - Crosses, columns, carvings and lettering are library files and are never generated.
  - A schema change bumps `schema_version` and updates `spec/reference` and `spec/jobs`.
  - `to_confirm` is kept current.
- **Stack.**
  - Next.js 16, React 19, three.js 0.187 in `web/`, which imports `spec/` directly.
  - Tests run in vitest.
  - `npm run typecheck` runs tsc on the root and on `web/`.
- **Janus.**
  - The owner's personal Janus runs on this Mac at `http://127.0.0.1:8642`. Neither this work nor
    its tests may change it.
  - Janus reads its settings from the folder named by `JANUS_HOME`, which is `~/.janus` by
    default. A second Janus is the same program started with another `JANUS_HOME` and another
    port.
  - Janus's API accepts OpenAI-style chat requests with `image_url` parts (http(s) or
    `data:image/…` URLs). It keeps a conversation going with the `X-Janus-Session-Id` header.
  - It connects to tool servers listed under `mcp_servers` in its `config.yaml`; HTTP servers are
    given as `url` plus `headers`.
  - `platform_toolsets` decides which tools each entry point gets. Roveki's
    `deploy/janus/config.yaml` lists only its own door for `api_server`, `cron` and `webhook`,
    and `deploy/janus/check.sh` proves that no built-in toolset (terminal, files and so on) is
    enabled.
  - For staff use, the kit requires the app's Janus to run on a company-owned model key.
- **Drafting.** Drafting a spec uses the existing `specFromBrief` (`scripts/spec-from-brief.ts`),
  which makes one Claude request:
  - through the API when `ANTHROPIC_API_KEY` is set
  - otherwise through the signed-in `claude` CLI
- **Disk space.** The Mac's disk is nearly full (about 2.7 GB free). Keep new dependencies few,
  and clear build caches if space runs out.

## Approaches considered

Whichever way, the flow itself is built into the app first and works without Janus.

1. **Janus uses the app's tools through a door the app owns. Chosen.**
   - The chat window talks to Janus through the app's server.
   - Janus does the work by calling the app's tools, which are thin wrappers over the code the
     editor already uses.
   - This is the same pattern as Janus in Roveki.
   - Cost: the most to build, plus setting up the app's own Janus.
2. **The app does the work and Janus only talks.** Rejected: Janus would never act, and acting is
   what the owner asked for.
3. **Put Janus's own web screen inside the app.** Rejected: it looks like Janus rather than the
   app, and it can't show the 3D view, the build or the download.

## Design

### 1. shadcn/ui

- Add Tailwind CSS 4 and shadcn/ui to `web/`: a `components.json` file and components under
  `web/components/ui/`.
- My call: use shadcn's `base-nova` style, built on Base UI.
- Map today's colours onto shadcn's theme variables:

  | shadcn variable | Today's colour |
  | --- | --- |
  | `background` | `--ground` |
  | `card` | `--sheet` |
  | `foreground` | `--ink` |
  | `muted-foreground` | `--graphite` |
  | `border` | `--rule` |
  | `primary` | `--pearl` |
  | `destructive` | `--redline` |
  | an added `ok` colour | `--ok` |

  Keep the Barlow and Barlow Semi Condensed fonts.
- Rebuild the editor's controls from shadcn components:
  - Button
  - Input (the number fields keep arrow-key nudging and `aria-invalid`)
  - Select
  - Table
  - Badge
  - Alert
  - Separator
  - ScrollArea
  - Tooltip
- Unchanged:
  - The drawing-sheet frame and the title block stay. They are the app's own, styled with
    Tailwind.
  - The 3D viewer.
  - The responsive steps: three columns, then two below 1180 px, then one below 760 px.
- Remove the hand-written CSS the components replace.

### 2. Saved jobs

- **Where.**
  - The store is `MONUMENT_DATA_DIR`, by default `<repo>/data`. It is listed in `.gitignore`,
    because company jobs don't belong in the test repository.
  - Each job is `data/jobs/<job-id>/`.
  - A job id is the slug from `job.name` plus a short random suffix.
- **Versions.**
  - A job holds `v1.json`, `v2.json`, and so on. Each one is a full spec.
  - A version is never rewritten, and nothing is deleted.
  - Undo writes a new version equal to an earlier one.
- **Log.** `data/jobs/<job-id>/log.jsonl` has one line per change:
  - time
  - who: `person` or `janus`
  - action
  - from and to version
  - a short description, such as "headstone h 900 → 950"
- **Pictures.** Uploads are stored as `data/uploads/<upload-id>.<ext>`: png, jpg or webp, up to
  10 MB.
- **The brief.** A drafted job keeps what it was drafted from: `brief.txt`, which holds the
  person's own messages exactly as typed, and a copy of any picture. This lets anyone see where
  each `given` number came from.
- **Chat messages.** The chat route records each person's message (text and upload id) in
  `data/chats/<session-id>/messages.jsonl` with a message id, so a draft can point at exactly
  what the person said.
- **Read-only specs.** The reference jobs (`spec/reference`), the past jobs (`spec/jobs`) and
  anything drafted from briefs (`tests/briefs/out`) are never changed. "Save as job" copies one
  into the store.
- **The editor.**
  - The editor lists saved jobs in a "Saved jobs" group and can open them.
  - A saved job has a Save button, which writes a new version with who `person`.
  - A read-only spec has "Save as job" instead.

### 3. The flow without Janus

- **One set of app functions.** Drafting, the job store, changes, undo, builds and build status
  live in `web/lib/` as plain functions. The app's screens call them through server actions.
  Janus's door calls the same functions. Nothing is written twice.
- **New job screen** (`/new`, reached from a New job button in the editor's top bar):
  - It takes a picture (picker, paste or drop), a description, and an optional cemetery and
    section.
  - Draft runs `specFromBrief` with exactly what the person entered.
  - If the provenance check finds untraced numbers, nothing is saved and the screen shows the
    problems.
  - Otherwise the job is saved, with its brief and picture, and opens in the editor.
  - While it runs, the screen shows that drafting takes a little while (one Claude request).
- **In the editor:**
  - Saved jobs show Save, Undo and a short history from the job log.
  - After Build, the checks panel shows the build's status. Once built, it shows Download
    SketchUp file; on failure, it shows the error text.

### 4. Build hand-off and download

This defines the contract that sessions 3 and 4 will meet.

- **Queue file.** The app writes `queue/<name>.json` as it does today. The file holds the spec
  only. Which job and version it came from is recorded in `data/jobs/<job-id>/builds.jsonl`.
- **What the SketchUp watcher writes back.** This is built in sessions 3 and 4, not here:
  - on success, `built/<name>.skp`
  - on failure, `built/<name>.error.txt`
  - The watcher may move the queue file to `queue/done/`.
  - The folder is `MONUMENT_BUILT_DIR`, by default `<repo>/built`, which is gitignored.
- **Status.**

  | Status | Meaning |
  | --- | --- |
  | `queued` | No output yet |
  | `built` | The `.skp` file exists |
  | `failed` | The error file exists; its text is shown |

- **Download.** `GET /api/builds/<name>/file` serves the `.skp` file as an attachment. It accepts
  only names that match the queue file pattern, so no path outside `built/` can be reached.
- **README.** Its "Build queue" section gets the contract.

### 5. Janus's door

- **The route.** A Next.js route at `web/app/api/janus/mcp/[transport]/route.ts`, using
  `mcp-handler` as Roveki does.
- **The token.**
  - It accepts only `Authorization: Bearer <MONUMENT_JANUS_TOKEN>`, compared in constant time.
  - It refuses everything when the token isn't set.
- **The tools.**
  - One registry in `web/lib/janus/tools.ts`, which tests call directly.
  - Each tool is a thin wrapper over existing code: `listSpecs`, `validateSpec`, `setNumber`,
    `setSection`, `specFromBrief`, `queueSpec` and the job store.
- **Reading:**

  | Tool | What it does |
  | --- | --- |
  | `list_specs` | Every spec the app holds (reference, past, saved, drafted) with id, group, name, type, overall size and problem count |
  | `get_spec` | A spec, its check result and its `to_confirm` list |
  | `list_sections` | Cemeteries and sections, from the rules file |
  | `check_spec` | Checks a spec, optionally against a cemetery and section |
  | `list_builds`, `get_build` | Build status, with the download link once built |
  | `get_job_history` | A job's log |

- **Changing:**

  | Tool | What it does |
  | --- | --- |
  | `draft_spec` | Takes one or more message ids from the current chat, plus an optional cemetery and section. The brief is built from exactly those messages: the person's words and their picture, never text Janus writes. Runs `specFromBrief`. If its provenance check finds a number that isn't in the brief or traced to a reference job, it saves nothing and returns the problems, so Janus can ask the person or try again. Otherwise it saves a new job, including when the validator found problems, which Janus can then fix, and returns them. |
  | `save_as_job` | Copies a read-only spec into the store |
  | `set_size` | Job id, part id or `envelope`, and w/d/h. Same rule as the form: the changed number loses its `given`/`assumed` record. Nothing else changes; the envelope is not adjusted. |
  | `set_section` | Job id, cemetery, section |
  | `queue_build` | Checks the job's latest version with the validator and its section rules, the same gate as the editor's Build button today, and queues it. Refuses when it has problems, and returns them. Open `to_confirm` items do not block a build; Janus tells the person how many are open, and the job card shows them. |
  | `undo` | Restores a job's previous version |

- **Every change** is logged with who `janus`.
- **Not reachable through the door:**
  - deleting anything
  - writing reference or past jobs
  - writing files directly
- **Tool descriptions** tell Janus:
  - work in millimetres
  - never state a dimension it didn't get from a tool
  - crosses, columns, carvings and lettering come from the parts library

### 6. The chat window

- **Opening it.**
  - The page is `/janus` in `web/`.
  - The editor's Janus button opens it with `window.open(url, "janus")`, so the same window is
    reused.
  - It can also be opened directly.
- **Layout.**
  - The conversation, with Janus's replies streamed as they arrive.
  - A message box that takes pictures from a file picker, a paste or a drop.
  - A "New chat" button.
- **Sending.** The browser posts to the app's route `/api/janus/chat`. That route:
  1. saves any picture to `data/uploads`, and records the message with its id (see Saved jobs)
  2. calls Janus's `/v1/chat/completions` with streaming. The picture goes as a `data:image/…`
     URL, so Janus sees it, with a line naming the message id, so Janus can pass it to
     `draft_spec`.
  3. sends `X-Janus-Session-Id`, one id per conversation, kept in the window's localStorage
  4. adds a short system message from `web/lib/janus/instructions.md` that says what the app is
     and how to use its tools
  5. streams the reply back

  `JANUS_URL` (by default `http://127.0.0.1:8643`) and `JANUS_API_KEY` stay on the server.
- **Job cards.**
  - After each reply, the window asks the app which jobs Janus changed since the message was
    sent, using the job logs. It shows a card for each.
  - Each card has:
    - the job name, type and overall size
    - the number of problems
    - a small 3D view, reusing the viewer
    - the build status
    - Open in editor
    - Download SketchUp file, once built
- **When Janus can't be reached.** The chat says so plainly and gives the address it tried.
- **When Janus isn't set up** (`JANUS_URL` or `JANUS_API_KEY` unset), the editor's Janus button
  says so and points to the setup script. Every other screen works as before.

### 7. The app's own Janus

- **Separate from the owner's Janus.** The app's Janus is the same program started with:
  - `JANUS_HOME=~/.janus-monument`, outside the repository, because it holds sign-ins and
    conversations
  - its own API port, 8643
  - its own `API_SERVER_KEY`
- **Its settings live in the repository** under `deploy/janus/`, modelled on Roveki's:
  - **`config.yaml`.**
    - It lists one tool server, `monument`, the app's door.
    - It gives `api_server` and `cron` only that server (`platform_toolsets`).
    - It enables no built-in toolsets.
    - It switches memory and learning off. The app is Janus's memory: Janus reads jobs, logs and
      rules from the app each time.
  - **`check.sh`.** Ported from Roveki. It fails if any built-in toolset is enabled, or if the
    `monument` tools are not registered.
  - **A setup script.** It creates `~/.janus-monument` from these files and generates
    `API_SERVER_KEY` and `MONUMENT_JANUS_TOKEN`. It writes them to `~/.janus-monument/.env` and
    to the app's `web/.env.local`, which is gitignored.
  - **A start script.** It runs the app's Janus with that home.
- **The model.** The owner signs in to a model provider once for this Janus (`janus model` with
  `JANUS_HOME` set), or gives it a key. For the owner's own testing, the owner's own account is
  fine. For staff, it must be a company-owned key.
- **Defaults.** `JANUS_URL` defaults to `http://127.0.0.1:8643`. The app never talks to the
  owner's Janus on 8642.

### 8. Keeping the two windows in step

- After each reply, the chat window posts the changed job ids and versions on a
  `BroadcastChannel("monument-jobs")`.
- **In the editor:**
  - If that job is open with no unsaved edits, it loads the new version and says "Janus updated
    this job".
  - If there are unsaved edits, it shows "Janus saved a newer version" with two choices: "Load
    it" or "Keep mine". Keeping yours and saving writes yet another version, so nothing is lost.
- When the editor window regains focus, it re-checks the version of the open job.
- "Open in editor" on a card opens or focuses the editor window (`window.open(url, "editor")`)
  at that job.

## Testing

- **The flow without Janus**, with Janus unset:
  - New job drafts and saves a job, using the fake Claude backend
  - Save, Undo, Build, status
  - the download, with a stand-in `.skp`
- **The tools**, run directly against a temporary data folder:
  - drafting, with the existing fake Claude backend
  - each change and undo
  - read-only refusal
  - `queue_build` refusing a spec with problems
  - `list_specs` covering every group
- **The door.**
  - It refuses a missing or wrong token.
  - It lists the tools.
  - One tool call goes through MCP.
  - Importing an `mcp-handler` route in a test can hang on a timer. Roveki's `door.test.ts`
    shows the fix.
- **The chat route**, against a stand-in Janus that streams a fixed reply:
  - the key never reaches the browser
  - the picture is saved and forwarded
  - the session header is sent
- **The download route.** A stand-in `.skp` is served as an attachment, and bad names are
  refused.
- **The two windows.** Opening a job, a broadcast change, and the unsaved-edits choice.
- **In the browser:**
  - The editor on shadcn, at desktop and phone widths.
  - With Janus off: New job with `tests/briefs/05.png` gives a saved job in the editor. Build
    shows "Waiting for the SketchUp machine", and then the download works with a stand-in
    `.skp`.
  - `deploy/janus/check.sh` passes against the app's Janus.
  - The chat window with `tests/briefs/05.png`, through the app's own Janus once the owner has
    signed it in to a model. A job card appears, and "Open in editor" works.
  - The editor updates live.
  - The download shows "Waiting for the SketchUp machine", and then works with a stand-in
    `.skp`.
- **Done when:**
  - `npm test` and `npm run typecheck` pass.
  - Both reference jobs validate.
  - The browser checks above pass.

## What counts as a problem

These calls were made after the design review:

- **What blocks a build.** Only the validator and its section rules block one, as they do in the
  editor today.
- **Untraced numbers.** These are caught when the spec is drafted. `draft_spec` refuses to save
  a draft with a number that isn't in the person's words or traced to a reference job.
- **Changed numbers.** A number changed later, by a person or by Janus, loses its source record,
  as in the form. The job log records who changed it, when, and the old and new values.
  Together, every number is traced to the brief, to a reference job, or to a logged change. No
  schema change is needed.
- **Open `to_confirm` items.** These don't block a build. They are shown and counted.

## Left to the builder

- The exact shadcn components and spacing, and the chat window's layout details.
- How to read Janus's stream, and whether to show tool activity ("Drafting the spec…") if the
  stream carries it.
- The id formats and the upload size limit, within the bounds above.
- How the tool registry is split across files.

## Known risks

- **Whether Janus's model can see pictures.** If it can't, Janus can still pass the upload id
  to `draft_spec`, and Claude reads the picture there.
- **Cost of drafting.** Each draft is one Claude request, on the owner's subscription or an API
  key.
- **Signing in.** The app's Janus can't answer until the owner signs it in to a model. Until
  then, the chat shows that Janus isn't ready, and the browser check waits.
