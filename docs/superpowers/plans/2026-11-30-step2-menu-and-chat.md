# Step 2: The app menu and the chat page. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every page of the app a menu down the left side, and add a Janus chat page that
streams replies from the app's own Janus through the app's server.

**Architecture:**
- **The chat route.** `POST /api/janus/chat` takes the person's message and one optional
  picture as form data, checks them, and calls Janus's `/v1/chat/completions` with streaming.
  It streams the reply back as plain text, and Janus's key never leaves the server. The logic
  lives in `web/lib/janus/`, and the route file is a thin wrapper.
- **The menu.** shadcn's `sidebar` sits in the root layout. The editor stays at `/`, and its
  breakpoints become container queries, so they measure the space beside the menu.
- **The chat page.** `/janus` holds one self-contained `Chat` component, so the later slide-out
  panel can reuse it.

**Tech Stack:**
- Next.js 16.4 (route handlers, `next/navigation`) and React 19.3
- shadcn/ui `base-nova`: `sidebar` and `textarea`
- lucide-react
- vitest 5, with `node:http` for the stand-in Janus

**Spec:** `docs/superpowers/specs/2026-11-30-janus-in-app-design.md`, sections 6 and 9, and
"Order of the steps", step 2.

## Global Constraints

- **Janus's address and key.**
  - `JANUS_URL` defaults to `http://127.0.0.1:8643`.
  - Nothing in this step, its tests or its browser checks calls the owner's Janus on
    `127.0.0.1:8642`.
  - `JANUS_API_KEY` is read only on the server. It never reaches the browser, in a response or
    in page props.
- **Pictures.**
  - png, jpg or webp, up to 10 MB (`10 * 1024 * 1024` bytes), one per message.
  - A picture goes to Janus as a `data:image/…;base64,` URL inside an `image_url` part.
- **Out of scope here.** No job store, no recorded messages, no job cards, no Janus tools. The
  instructions tell Janus it can't read or change jobs yet.
- **Replies.** Plain text with line breaks kept (`whitespace-pre-wrap`).
- **The menu.**
  - Header: "Metropolis Monuments".
  - Items: Editor (`/`) and Janus (`/janus`). It never lists a page that doesn't exist.
  - It folds to icons on a desktop, slides in below 768 px, and is light only.
- **The editor.**
  - It does the same things as before.
  - Its two `<main>` elements become `<div>`, because the menu's `SidebarInset` is now the
    page's `<main>`.
  - Its 1180 px and 760 px steps measure the space beside the menu.
- **shadcn.**
  - Run the CLI from the repo root.
  - Don't let it overwrite `button`, `input` or `separator`.
  - Remove the `cn` package it installs, and point imports at `@/lib/utils`.
  - Don't hand-style controls.
- **Disk.** About 2.0 GB is free. Check `df -h /System/Volumes/Data` before installing, and stop
  if under 1 GB.
- **Branch.** Work on `menu-and-chat`, which is already cut from `main` at `b20f236`. Don't push.
- **Commits.** Messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

Checked in the browser in Task 4, Step 3:

1. **Sending again mid-reply.** While a reply streams, Send and Enter do nothing, typing still
   works, and "Janus is replying…" shows from the moment the message is sent.
2. **A long reply.** The conversation keeps the newest text in view as it streams.
3. **Folding the menu on a desktop.** The editor's columns reflow to the new width, and the 3D
   view resizes and stays framed.
4. **Phone width (375 px):**
   - the menu hides behind its button
   - neither page scrolls sideways
   - the message box and its buttons fit
5. **Reloading mid-reply.** The page doesn't show "replying" forever. The conversation as of the
   last finished reply comes back, plus the person's last message.

---

### Task 1: The chat route

**Files:**
- Create: `web/lib/janus/picture.ts`, `web/lib/janus/chat.ts`, `web/lib/janus/instructions.md`,
  `web/app/api/janus/chat/route.ts`
- Test: `tests/janus-chat.test.ts`, with the stand-in in `tests/stand-in-janus.ts`

**Interfaces:**
- Produces (`web/lib/janus/picture.ts`, no Node imports, used by the browser too):
  - `PICTURE_TYPES: readonly ["image/png", "image/jpeg", "image/webp"]`
  - `MAX_PICTURE_BYTES = 10 * 1024 * 1024`
  - `checkPicture(p: { type: string; size: number }): string | null`, which returns
    `"Pictures must be png, jpg or webp."` or `"Pictures must be 10 MB or smaller."`, or null
- Produces (`web/lib/janus/chat.ts`):
  - `janusConfig(env?: Record<string, string | undefined>): { url: string; apiKey?: string }`.
    It defaults `env` to `process.env`, defaults the url to `http://127.0.0.1:8643` and drops a
    trailing `/`.
  - `type ChatInput = { sessionId: string; text: string; picture?: { type: string; bytes: Uint8Array } }`
  - `janusRequestBody(input: ChatInput, instructions: string)`. It returns
    `{ model: "janus-agent", stream: true, messages: [system, user] }`. The user content is the
    plain text, or `[{type:"text",text}, {type:"image_url",image_url:{url}}]` when there is a
    picture.
  - `replyText(body: ReadableStream<Uint8Array>): AsyncGenerator<string>`. It reads SSE `data:`
    lines and yields `choices[0].delta.content`. It skips other events
    (`event: janus.tool.progress`) and stops at `data: [DONE]`.
  - `forwardChat(input: ChatInput, config, instructions: string, fetchFn = fetch): Promise<Response>`
  - `CUT_OFF = "\n\n(The reply stopped before it finished.)"`
- Produces (`tests/stand-in-janus.ts`):
  - `startStandInJanus(reply?: (req: { headers: IncomingHttpHeaders; body: any }) => { status?: number; chunks?: string[]; done?: boolean })`
  - It returns `Promise<{ url: string; requests: { headers; body }[]; close(): Promise<void> }>`.
  - It listens on `127.0.0.1` port 0. By default it streams a progress event, then the chunks
    `"The headstone "` and `"is 500 mm."`, then `[DONE]`.
  - Run directly (`tsx tests/stand-in-janus.ts 8699`), it listens on that port. Its reply
    describes what it got: `Stand-in Janus got "<text>"`, plus ` and a picture` when there is
    one.

- [ ] **Step 1: Write `tests/janus-chat.test.ts`.** The cases call the route's `POST` with a
  `Request` carrying `FormData` (`sessionId`, `text`, optional `picture` as a `File`). Before
  each case, set `JANUS_URL` to the stand-in and `JANUS_API_KEY` to `"test-key-123"`, and
  restore both after.

  | Test | Asserts |
  | --- | --- |
  | `streams Janus's reply text back` | status 200, `content-type` starts `text/plain`, text is `"The headstone is 500 mm."` |
  | `sends the key to Janus and never to the browser` | the stand-in saw `authorization: Bearer test-key-123`; neither the response headers nor the body contain `test-key-123` |
  | `sends the conversation id` | the stand-in saw `x-janus-session-id` equal to the sent `sessionId` |
  | `sends the app's instructions and the person's words` | `body.stream === true`; `messages[0].role === "system"` and its content contains `millimetres`; `messages[1]` is `{ role: "user", content: "<the typed text>" }` |
  | `forwards a picture as a data URL` | the second content part's url starts `data:image/png;base64,` and decodes to the sent bytes |
  | `refuses a picture over 10 MB` | 413, error `"Pictures must be 10 MB or smaller."`, the stand-in got no request |
  | `refuses a picture that isn't png, jpg or webp` | `image/gif` gives 415, error `"Pictures must be png, jpg or webp."`, no request |
  | `refuses an empty message` | blank text and no picture give 400, no request |
  | `refuses a bad conversation id` | `"a\nb"` and an empty id give 400, no request |
  | `says Janus isn't set up when there is no key` | `JANUS_API_KEY` unset gives 503, `{ error: "Janus isn't set up for this app yet." }`, no request |
  | `names the address when Janus can't be reached` | a closed port gives 502, and the error contains that url |
  | `passes on Janus refusing the request` | the stand-in answers 401 `{error:{message:"Invalid API key"}}`; 502, error `"Janus refused the request (401): Invalid API key"` |
  | `says when a reply stops early` | the stand-in ends without `[DONE]`; the text is `"The headstone is 500 mm." + CUT_OFF` |
  | `uses the app's own Janus by default` | `janusConfig({}).url === "http://127.0.0.1:8643"`; `janusConfig({ JANUS_URL: "http://x:1/" }).url === "http://x:1"` |
  | `checks a picture's type and size` | `checkPicture` on `{type:"image/webp", size: MAX_PICTURE_BYTES}` gives null; `size + 1` gives the size message; `"application/pdf"` gives the type message |

- [ ] **Step 2: Run** `npx vitest run tests/janus-chat.test.ts`. Expected: it FAILS, because
  the modules don't exist yet.
- [ ] **Step 3: Write `picture.ts`, `chat.ts` and `instructions.md`.**
  - In `forwardChat`, errors are JSON `{ error }`:
    - no key: 503, before any fetch
    - fetch throws: 502 `Janus can't be reached at <url>.`
    - non-OK answer: 502 `Janus refused the request (<status>): <error.message or status text>`
  - On success, the response is a `ReadableStream` of `replyText` chunks, with
    `content-type: text/plain; charset=utf-8` and `cache-control: no-store`.
  - It appends `CUT_OFF` when the stream ends without `[DONE]` or errors.
  - Headers sent to Janus: `Authorization: Bearer <key>`, `Content-Type: application/json`,
    `X-Janus-Session-Id`.
  - `instructions.md`, in a few plain lines:
    - Janus is the assistant inside Metropolis Monuments' monument design app.
    - All sizes are millimetres.
    - It can talk and look at pictures, but it can't yet read, change or build jobs, so it says
      so and never states a dimension as if it came from a job.
    - Crosses, columns, carvings and lettering come from the parts library and are never made
      up.
- [ ] **Step 4: Write `route.ts`.**
  - `export const dynamic = "force-dynamic"`, and `POST(request: Request)`.
  - Read `formData()`.
  - `sessionId` must match `/^[A-Za-z0-9-]{1,64}$/`. If not, 400 `"Start a new chat and try again."`.
  - `text` is trimmed, and it or a picture must be present. If neither, 400
    `"Type a message or add a picture."`.
  - For a picture: `checkPicture` gives 415 for the wrong type and 413 for too large.
  - Read the instructions from `join(repoRoot(), "web/lib/janus/instructions.md")` on each
    request. `repoRoot` comes from `web/lib/specs.ts`.
  - Return `forwardChat(input, janusConfig(), instructions)`.
- [ ] **Step 5: Run** `npx vitest run tests/janus-chat.test.ts`, then `npm test` and
  `npm run typecheck`. Expected: all pass, with 5 skipped as before, and no type errors.
- [ ] **Step 6: Commit** these files: "Step 2: chat route to the app's Janus".

### Task 2: The app menu

**Files:**
- Create, with the shadcn CLI:
  - `web/components/ui/sidebar.tsx`, `sheet.tsx`, `skeleton.tsx`, `tooltip.tsx`, `textarea.tsx`
  - `web/hooks/use-mobile.ts`
- Create: `web/lib/menu.ts`, `web/app/app-menu.tsx`, `web/app/janus/page.tsx` (a placeholder
  until Task 3: a header with the menu button and the title "Janus")
- Modify:
  - `web/app/layout.tsx`
  - `web/app/page.tsx` (metadata title "Editor")
  - `web/app/editor.tsx`: a `SidebarTrigger` first in the header; the two `<main>` become
    `<div>`; `max-[760px]:` becomes `@max-[760px]:`
  - `web/app/globals.css`: the sidebar colour variables; `@media (max-width: …)` becomes
    `@container (max-width: …)` for 1180 px and 760 px
  - `package.json`, `package-lock.json`
- Test: `tests/menu.test.ts`

**Interfaces:**
- Produces:
  - `MENU_ITEMS: readonly { href: "/" | "/janus"; label: string }[]` = Editor `/`, Janus `/janus`
  - `isCurrent(href: string, pathname: string): boolean`, where `/` matches only `/`, and
    others match themselves or a sub-path
  - `AppMenu`, a client component
  - `SidebarTrigger`, used by both pages' headers

- [ ] **Step 1: Write `tests/menu.test.ts`:**
  - `lists only pages that exist`: for each item, `web/app/page.tsx` (for `/`) or
    `web/app<href>/page.tsx` exists.
  - `marks the page you are on`:
    - `isCurrent("/", "/")` is true
    - `isCurrent("/", "/janus")` is false
    - `isCurrent("/janus", "/janus")` is true
    - `isCurrent("/janus", "/janus/x")` is true
    - `isCurrent("/janus", "/januses")` is false
- [ ] **Step 2: Run** `npx vitest run tests/menu.test.ts`. Expected: it FAILS, because there is
  no module.
- [ ] **Step 3: Add the components.**
  - Check the disk first.
  - Run `npx shadcn add sidebar textarea -y` from the root, without `-o`.
  - Then `git diff --exit-code web/components/ui/button.tsx web/components/ui/input.tsx web/components/ui/separator.tsx`.
    Restore those files from git if they changed.
  - Run `npm uninstall cn`.
  - Point every `from "cn"` under `web/` at `@/lib/utils`.
  - In `globals.css`:
    - keep the sidebar variables the CLI adds, set to `--sidebar #f6f7f5`,
      `--sidebar-foreground #1e2a33`, `--sidebar-primary #2f4a63`,
      `--sidebar-primary-foreground #fff`, `--sidebar-accent #e9ecea`,
      `--sidebar-accent-foreground #1e2a33`, `--sidebar-border #c5cccf` and
      `--sidebar-ring #2f4a63`
    - delete any `.dark` block it adds
- [ ] **Step 4: Write `menu.ts` and `app-menu.tsx`.**
  - `Sidebar collapsible="icon"`.
  - `SidebarHeader` holds "Metropolis Monuments", in the heading font.
  - Each item is a `SidebarMenuButton` with `tooltip={label}` and `isActive={isCurrent(...)}`,
    rendered as a `next/link` through Base UI's `render` prop.
  - Icons: `PencilRuler` for Editor, `MessageSquare` for Janus.
  - Add a `SidebarRail`.
- [ ] **Step 5: Change `layout.tsx`.**
  - Read the `sidebar_state` cookie with `await cookies()`.
  - Render `<SidebarProvider defaultOpen={state !== "false"}><AppMenu /><SidebarInset className="@container">{children}</SidebarInset></SidebarProvider>`.
    Wrap it in `TooltipProvider` if the installed `SidebarProvider` doesn't already.
  - Metadata title `{ default: "Metropolis Monuments", template: "%s | Metropolis Monuments" }`.
- [ ] **Step 6: Make the editor fit beside the menu**, as listed under Files.
- [ ] **Step 7: Run** `npm test`, `npm run typecheck` and `npm run web:build`. Expected: all
  pass, with 5 skipped, and the build succeeds.
- [ ] **Step 8: Commit:** "Step 2: app menu".

### Task 3: The chat page

**Files:**
- Create: `web/lib/janus/history.ts`, `web/app/janus/chat.tsx`
- Modify: `web/app/janus/page.tsx`
- Test: `tests/janus-history.test.ts`

**Interfaces:**
- Consumes:
  - `checkPicture`, `PICTURE_TYPES` (Task 1)
  - the `POST /api/janus/chat` error shape `{ error: string }` (Task 1)
  - `SidebarTrigger` (Task 2)
- Produces (`web/lib/janus/history.ts`):
  - `STORAGE_KEY = "monument-janus-chat"`
  - `type ChatMessage = { id: string; role: "person" | "janus"; text: string; hadPicture?: boolean; error?: boolean }`
  - `loadHistory(storage: Pick<Storage, "getItem">): { sessionId: string; messages: ChatMessage[] } | null`
  - `saveHistory(storage: Pick<Storage, "setItem">, sessionId: string, messages: ChatMessage[]): void`
  - `clearHistory(storage: Pick<Storage, "removeItem">): void`
  - `newSessionId(): string`, which is `crypto.randomUUID()`
- Produces: `Chat({ ready }: { ready: boolean })` in `web/app/janus/chat.tsx`. It is
  self-contained, with no page layout inside it.

- [ ] **Step 1: Write `tests/janus-history.test.ts`.** Use an in-memory `Storage` stand-in.
  - `keeps a conversation`: save, then load, gives back the same id and messages.
  - `forgets a broken or old record`: not JSON, a wrong shape, or a missing `sessionId` gives
    null.
  - `starts a fresh conversation id`: two calls differ, and each matches
    `/^[A-Za-z0-9-]{1,64}$/`.
- [ ] **Step 2: Run** `npx vitest run tests/janus-history.test.ts`. Expected: it FAILS, because
  there is no module.
- [ ] **Step 3: Write `history.ts`.**
- [ ] **Step 4: Write `chat.tsx`.**
  - **The conversation.**
    - It is `role="log"` with `aria-busy` while a reply streams.
    - Person messages sit on the right on `bg-muted`, and Janus's on the left.
    - Error replies use `Alert variant="destructive"` with `role={undefined}`.
    - "Picture attached" shows under a person message with `hadPicture`. This visit's picture
      shows as a thumbnail from an object URL, which is never stored.
    - It scrolls to the newest text on each chunk, with no smooth scrolling.
  - **The box.**
    - A `Textarea` labelled "Message Janus". Enter sends, Shift+Enter adds a new line.
    - An outline `Button` "Add picture" (`ImagePlus`), which opens a hidden file input with
      `accept={PICTURE_TYPES.join(",")}`.
    - It also takes a picture pasted into the text box or dropped on the form.
    - A chosen picture shows as a thumbnail with a "Remove picture" button. A refused one shows
      `checkPicture`'s message under the box.
    - The `Send` button.
  - **Sending.**
    - It posts `FormData` to `/api/janus/chat`.
    - It adds the person's message and an empty Janus message, then shows "Janus is
      replying…".
    - It appends each decoded chunk to the Janus message.
    - On a non-OK answer, it shows the `{ error }` text as an error reply.
    - Send stays off until the reply ends.
    - It saves the history after sending and after each reply ends, never mid-chunk.
  - **The header.**
    - `SidebarTrigger`, then the title "Janus", then the outline `Button` "New chat" at the
      right.
    - New chat clears the history, starts a new id, and empties the box.
  - **When nothing has been said yet:** "Ask Janus about a monument, or add a picture of one.
    Janus can't read or change jobs yet."
  - **When not ready:** `Alert` "Janus isn't set up for this app yet. Everything else in the app
    works as usual." The text box and buttons are disabled.
  - **Layout.** The column is at most `42rem` wide and centred. The conversation scrolls, and
    the box stays at the bottom.
- [ ] **Step 5: Change `janus/page.tsx`.**
  - It is a server component with metadata title "Janus" and
    `export const dynamic = "force-dynamic"`.
  - It renders `<Chat ready={Boolean(janusConfig().apiKey)} />`. It passes nothing else from
    the config.
- [ ] **Step 6: Run** `npm test`, `npm run typecheck` and `npm run web:build`. Expected: all
  pass, with 5 skipped, and the build succeeds.
- [ ] **Step 7: Commit:** "Step 2: Janus chat page".

### Task 4: Docs and the browser check

**Files:**
- Modify:
  - `README.md`: Layout (`web/app/janus/`, `web/lib/janus/`, `web/hooks/`) and a short
    "Janus chat" section (`JANUS_URL`, `JANUS_API_KEY`, "isn't set up" without the key)
  - `CLAUDE.md`: project notes for the menu, the chat route, and the stand-in Janus for
    checks

- [ ] **Step 1: Write the README and CLAUDE.md lines.**
- [ ] **Step 2: Start the stand-in and the dev server.**
  - Start the stand-in with `npx tsx tests/stand-in-janus.ts 8699` in the background.
  - Write `web/.env.local` (it is gitignored) with `JANUS_URL=http://127.0.0.1:8699` and
    `JANUS_API_KEY=stand-in-key`.
  - Start preview `monument-preview`.
- [ ] **Step 3: Check in the browser** at 1440×900 and 375×812:
  - **The menu:**
    - both pages are listed, and the current one is marked
    - folding with the button and with Ctrl/⌘+B works
    - it slides in on the phone
  - **The editor:**
    - step 1's checks still pass: Karaolis headstone h 520 shows the 20 mm problem and turns
      Queue build off; Undo; Lezes with Anglican 8
    - the columns follow the menu's width
  - **The chat:**
    - a message streams back `Stand-in Janus got "…"`
    - a picture sent by the picker, and one by paste, gives `… and a picture`
    - a 12 MB file and a gif are refused under the box
    - New chat empties it
    - a reload keeps the conversation
  - **The key:** the page HTML and every response contain no `stand-in-key`.
  - Each Review Focus item.
  - **Not set up:** delete `web/.env.local`, restart, and the chat page shows "isn't set up"
    while the editor works.
  - When done, stop the stand-in, and reset the viewport to desktop.
- [ ] **Step 4: Commit:** "Step 2: docs for the menu and chat page".
