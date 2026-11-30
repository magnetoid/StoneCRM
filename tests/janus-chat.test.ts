import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { POST } from "../web/app/api/janus/chat/route.ts";
import { CUT_OFF, janusConfig } from "../web/lib/janus/chat.ts";
import { MAX_PICTURE_BYTES, checkPicture } from "../web/lib/janus/picture.ts";
import { startStandInJanus, type StandInReply } from "./stand-in-janus.ts";
import { allow } from "../web/lib/auth/guard.ts";

// The route asks the guard who is signed in; these tests stand in a drafter, or a refusal.
vi.mock("../web/lib/auth/guard.ts", () => ({ allow: vi.fn() }));
const signedIn = { ok: true, user: { id: "u1", name: "Dana", email: "drafter@monument.test", role: "drafter" } } as const;

const KEY = "test-key-123";
const SESSION = "0b6f7c1e-2d4a-4c55-9f1e-5c3a2b1d0e9f";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

function send(fields: { sessionId?: string; text?: string; picture?: File }) {
  const form = new FormData();
  form.set("sessionId", fields.sessionId ?? SESSION);
  form.set("text", fields.text ?? "How tall is the Karaolis headstone?");
  if (fields.picture) form.set("picture", fields.picture);
  return POST(new Request("http://app.test/api/janus/chat", { method: "POST", body: form }));
}

let janus: Awaited<ReturnType<typeof startStandInJanus>>;
let reply: StandInReply = {};
const saved = { url: process.env.JANUS_URL, key: process.env.JANUS_API_KEY };

beforeEach(async () => {
  vi.mocked(allow).mockResolvedValue(signedIn);
  reply = {};
  janus = await startStandInJanus(() => reply);
  process.env.JANUS_URL = janus.url;
  process.env.JANUS_API_KEY = KEY;
});

afterEach(async () => {
  await janus.close();
  for (const [name, value] of [["JANUS_URL", saved.url], ["JANUS_API_KEY", saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("chat route", () => {
  it("refuses a visitor who isn't signed in", async () => {
    vi.mocked(allow).mockResolvedValue({ ok: false, status: 401 });
    const response = await send({});
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Sign in first." });
    expect(janus.requests).toHaveLength(0);
  });

  it("refuses a role that can't use Janus", async () => {
    vi.mocked(allow).mockResolvedValue({ ok: false, status: 403 });
    const response = await send({});
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "Your role can't use Janus." });
  });

  it("streams Janus's reply text back", async () => {
    const res = await send({});
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^text\/plain/);
    expect(await res.text()).toBe("The headstone is 500 mm.");
  });

  it("sends the key to Janus and never to the browser", async () => {
    const res = await send({});
    const text = await res.text();
    expect(janus.requests[0].headers.authorization).toBe(`Bearer ${KEY}`);
    expect([...res.headers].join("\n")).not.toContain(KEY);
    expect(text).not.toContain(KEY);
  });

  it("sends the conversation id", async () => {
    await (await send({})).text();
    expect(janus.requests[0].headers["x-janus-session-id"]).toBe(SESSION);
  });

  it("sends the app's instructions and the person's words", async () => {
    await (await send({ text: "  What stone is the base?  " })).text();
    const body = janus.requests[0].body;
    expect(body.stream).toBe(true);
    expect(body.messages[0].role).toBe("system");
    expect(body.messages[0].content).toContain("millimetres");
    expect(body.messages[1]).toEqual({ role: "user", content: "What stone is the base?" });
  });

  it("forwards a picture as a data URL", async () => {
    const picture = new File([PNG], "concept.png", { type: "image/png" });
    await (await send({ text: "Draft this one", picture })).text();
    const parts = janus.requests[0].body.messages[1].content;
    expect(parts[0]).toEqual({ type: "text", text: "Draft this one" });
    expect(parts[1].type).toBe("image_url");
    const url: string = parts[1].image_url.url;
    expect(url.startsWith("data:image/png;base64,")).toBe(true);
    expect(new Uint8Array(Buffer.from(url.split(",")[1], "base64"))).toEqual(PNG);
  });

  it("refuses a picture over 10 MB", async () => {
    const picture = new File([new Uint8Array(MAX_PICTURE_BYTES + 1)], "big.png", { type: "image/png" });
    const res = await send({ picture });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "Pictures must be 10 MB or smaller." });
    expect(janus.requests).toHaveLength(0);
  });

  // The site is public, so a huge upload must not be held in memory before it is refused.
  function postStream(pieces: number, headers: Record<string, string> = {}) {
    const piece = new Uint8Array(1024 * 1024);
    const read = { pieces: 0 };
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (read.pieces === pieces) return c.close();
        read.pieces++;
        c.enqueue(piece);
      },
    });
    const init = { method: "POST", body, duplex: "half", headers: { "content-type": "multipart/form-data; boundary=x", ...headers } };
    return { read, res: POST(new Request("http://app.test/api/janus/chat", init as RequestInit)) };
  }

  it("stops reading a message over 11 MB", async () => {
    const { read, res } = postStream(50);
    expect((await res).status).toBe(413);
    expect(await (await res).json()).toEqual({ error: "Pictures must be 10 MB or smaller." });
    expect(read.pieces).toBeLessThanOrEqual(13);
    expect(janus.requests).toHaveLength(0);
  });

  it("refuses a message that says it is over 11 MB without reading it", async () => {
    const { read, res } = postStream(50, { "content-length": String(50 * 1024 * 1024) });
    expect((await res).status).toBe(413);
    expect(read.pieces).toBeLessThanOrEqual(1);
  });

  it("refuses a picture that isn't png, jpg or webp", async () => {
    const res = await send({ picture: new File([PNG], "a.gif", { type: "image/gif" }) });
    expect(res.status).toBe(415);
    expect(await res.json()).toEqual({ error: "Pictures must be png, jpg or webp." });
    expect(janus.requests).toHaveLength(0);
  });

  it("refuses an empty message", async () => {
    const res = await send({ text: "   " });
    expect(res.status).toBe(400);
    expect(janus.requests).toHaveLength(0);
  });

  it("refuses a bad conversation id", async () => {
    expect((await send({ sessionId: "a\nb" })).status).toBe(400);
    expect((await send({ sessionId: "" })).status).toBe(400);
    expect(janus.requests).toHaveLength(0);
  });

  it("says Janus isn't set up when there is no key", async () => {
    delete process.env.JANUS_API_KEY;
    const res = await send({});
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "Janus isn't set up for this app yet." });
    expect(janus.requests).toHaveLength(0);
  });

  it("names the address when Janus can't be reached", async () => {
    const closed = createServer();
    await new Promise<void>((r) => closed.listen(0, "127.0.0.1", r));
    const url = `http://127.0.0.1:${(closed.address() as AddressInfo).port}`;
    await new Promise<void>((r) => closed.close(() => r()));
    process.env.JANUS_URL = url;
    const res = await send({});
    expect(res.status).toBe(502);
    expect((await res.json()).error).toContain(url);
  });

  it("passes on Janus refusing the request", async () => {
    reply = { status: 401, json: { error: { message: "Invalid API key" } } };
    const res = await send({});
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "Janus refused the request (401): Invalid API key" });
  });

  it("says when a reply stops early", async () => {
    reply = { done: false };
    expect(await (await send({})).text()).toBe("The headstone is 500 mm." + CUT_OFF);
  });
});

describe("Janus settings", () => {
  it("uses the app's own Janus by default", () => {
    expect(janusConfig({}).url).toBe("http://127.0.0.1:8643");
    expect(janusConfig({ JANUS_URL: "http://x:1/" }).url).toBe("http://x:1");
    expect(janusConfig({ JANUS_API_KEY: "k" }).apiKey).toBe("k");
  });

  it("checks a picture's type and size", () => {
    expect(checkPicture({ type: "image/webp", size: MAX_PICTURE_BYTES })).toBeNull();
    expect(checkPicture({ type: "image/jpeg", size: MAX_PICTURE_BYTES + 1 })).toBe("Pictures must be 10 MB or smaller.");
    expect(checkPicture({ type: "application/pdf", size: 10 })).toBe("Pictures must be png, jpg or webp.");
  });
});
