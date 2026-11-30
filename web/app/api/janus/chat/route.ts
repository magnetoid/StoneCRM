// The chat page posts here. This route checks the message and passes it to the app's own Janus.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { forwardChat, janusConfig, type ChatInput } from "../../../../lib/janus/chat.ts";
import { PICTURE_TYPES, checkPicture } from "../../../../lib/janus/picture.ts";
import { repoRoot } from "../../../../lib/specs.ts";

export const dynamic = "force-dynamic";

const SESSION_ID = /^[A-Za-z0-9-]{1,64}$/;
const refuse = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return refuse(400, "Type a message or add a picture.");
  }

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
