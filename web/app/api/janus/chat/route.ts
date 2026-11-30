// The chat page posts here. This route checks the message and passes it to the app's own Janus.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { allow } from "../../../../lib/auth/guard.ts";
import { forwardChat, janusConfig, type ChatInput } from "../../../../lib/janus/chat.ts";
import { MAX_PICTURE_BYTES, PICTURE_TYPES, checkPicture } from "../../../../lib/janus/picture.ts";
import { repoRoot } from "../../../../lib/specs.ts";

export const dynamic = "force-dynamic";

const SESSION_ID = /^[A-Za-z0-9-]{1,64}$/;
/** The largest picture, plus room for the words and the form's own lines. */
const MAX_BODY_BYTES = MAX_PICTURE_BYTES + 1024 * 1024;
const TOO_BIG = "Pictures must be 10 MB or smaller.";
const refuse = (status: number, error: string) => Response.json({ error }, { status });

/**
 * The posted form, read no further than MAX_BODY_BYTES: the site is public, and request.formData()
 * would hold an upload of any size in memory before the picture's size could be checked.
 */
async function readForm(request: Request): Promise<FormData | "too big" | null> {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return "too big";
  if (!request.body) return null;
  const reader = request.body.getReader();
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return "too big";
    }
    pieces.push(value);
  }
  try {
    const type = request.headers.get("content-type") ?? "";
    return await new Response(new Blob(pieces), { headers: { "content-type": type } }).formData();
  } catch {
    return null;
  }
}

export async function POST(request: Request): Promise<Response> {
  const access = await allow("janus");
  if (!access.ok) return refuse(access.status, access.status === 401 ? "Sign in first." : "Your role can't use Janus.");

  const form = await readForm(request);
  if (form === "too big") return refuse(413, TOO_BIG);
  if (!form) return refuse(400, "Type a message or add a picture.");

  const sessionId = form.get("sessionId");
  if (typeof sessionId !== "string" || !SESSION_ID.test(sessionId)) {
    return refuse(400, "Start a new chat and try again.");
  }

  const raw = form.get("text");
  const text = typeof raw === "string" ? raw.trim() : "";
  const file = form.get("picture");
  const picture = file instanceof File && file.size > 0 ? file : null;
  if (!text && !picture) return refuse(400, "Type a message or add a picture.");

  const input: ChatInput = { sessionId, text };
  if (picture) {
    const problem = checkPicture(picture);
    if (problem) {
      const rightType = (PICTURE_TYPES as readonly string[]).includes(picture.type);
      return refuse(rightType ? 413 : 415, problem);
    }
    input.picture = { type: picture.type, bytes: new Uint8Array(await picture.arrayBuffer()) };
  }

  const instructions = readFileSync(
    /*turbopackIgnore: true*/ join(repoRoot(), "web", "lib", "janus", "instructions.md"),
    "utf8",
  );
  return forwardChat(input, janusConfig(), instructions);
}
