// A stand-in for Janus's /v1/chat/completions, for tests and browser checks.
// It never talks to a real Janus. Run it on its own with: npx tsx tests/stand-in-janus.ts 8699
import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { pathToFileURL } from "node:url";

export type StandInRequest = { headers: IncomingHttpHeaders; body: any };
export type StandInReply = {
  status?: number;
  /** The JSON body sent with a non-200 status. */
  json?: unknown;
  chunks?: string[];
  /** false ends the stream without `data: [DONE]`, as if Janus stopped mid-reply. */
  done?: boolean;
  /** A pause before each chunk, so a browser check can watch the reply arrive. */
  delayMs?: number;
};

const DEFAULT_CHUNKS = ["The headstone ", "is 500 mm."];
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function startStandInJanus(reply?: (req: StandInRequest) => StandInReply, port = 0) {
  const requests: StandInRequest[] = [];
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    let body: any = null;
    try {
      body = JSON.parse(raw);
    } catch {
      body = raw;
    }
    const got: StandInRequest = { headers: req.headers, body };
    requests.push(got);
    const out = reply?.(got) ?? {};

    if (out.status && out.status !== 200) {
      res.writeHead(out.status, { "content-type": "application/json" });
      res.end(JSON.stringify(out.json ?? {}));
      return;
    }
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    res.write(`event: janus.tool.progress\ndata: {"tool":"thinking","label":"Thinking"}\n\n`);
    for (const text of out.chunks ?? DEFAULT_CHUNKS) {
      if (out.delayMs) await pause(out.delayMs);
      const chunk = { object: "chat.completion.chunk", choices: [{ index: 0, delta: { content: text } }] };
      res.write(`data: ${JSON.stringify(chunk)}\n\n`);
    }
    if (out.done !== false) res.write("data: [DONE]\n\n");
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  const { port: bound } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${bound}`,
    requests,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** What the person sent, from the last user message. */
function lastUserMessage(body: any): { text: string; picture: boolean } {
  const user = [...(body?.messages ?? [])].reverse().find((m: any) => m.role === "user");
  if (!user) return { text: "", picture: false };
  if (typeof user.content === "string") return { text: user.content, picture: false };
  const parts: any[] = user.content ?? [];
  return {
    text: parts.filter((p) => p.type === "text").map((p) => p.text).join(" "),
    picture: parts.some((p) => p.type === "image_url"),
  };
}

// Run on its own for browser checks: it describes what it got, word by word.
// A message containing "long" gets a long reply, to check scrolling.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] ?? 8699);
  const janus = await startStandInJanus(({ body }) => {
    const { text, picture } = lastUserMessage(body);
    const said = `Stand-in Janus got "${text}"${picture ? " and a picture" : ""}.`;
    const long = /long/i.test(text)
      ? Array.from({ length: 80 }, (_, i) => `\nLine ${i + 1} of a long reply.`)
      : [];
    return { chunks: [...said.split(/(?<= )/), ...long], delayMs: 60 };
  }, port);
  console.log(`Stand-in Janus listening on ${janus.url}`);
}
