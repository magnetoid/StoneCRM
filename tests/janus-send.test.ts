import { afterEach, describe, expect, it } from "vitest";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { sendMessage } from "../web/lib/janus/send.ts";

// A stand-in for the app's own chat route, so the real fetch and its cancelling are used.
let server: Server | undefined;
let closed: Promise<void>;

async function startRoute(handle: (req: IncomingMessage, res: ServerResponse) => void): Promise<typeof fetch> {
  let markClosed!: () => void;
  closed = new Promise((resolve) => (markClosed = resolve));
  server = createServer((req, res) => {
    res.on("close", markClosed);
    handle(req, res);
  });
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return ((url: string, init?: RequestInit) => fetch(base + url, init)) as typeof fetch;
}

afterEach(async () => {
  server?.closeAllConnections();
  await new Promise((resolve) => server?.close(resolve));
  server = undefined;
});

function message(): FormData {
  const form = new FormData();
  form.set("sessionId", "test-session");
  form.set("text", "How tall is the headstone?");
  return form;
}

describe("sending a message", () => {
  it("streams the reply and keeps it once it ends", async () => {
    const fetchFn = await startRoute((_req, res) => {
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      res.write("The headstone ");
      setTimeout(() => res.end("is 500 mm."), 20);
    });
    const seen: string[] = [];
    const reply = sendMessage(message(), { onText: (t) => seen.push(t), isLeaving: () => false, fetchFn });
    expect(await reply.settled).toEqual({ text: "The headstone is 500 mm." });
    expect(seen.at(-1)).toBe("The headstone is 500 mm.");
  });

  it("stops the request and keeps nothing when the chat closes mid-reply", async () => {
    const fetchFn = await startRoute((_req, res) => {
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      res.write("The headstone "); // and never finishes
    });
    let reply!: ReturnType<typeof sendMessage>;
    const firstText = new Promise<void>((resolve) => {
      reply = sendMessage(message(), { onText: () => resolve(), isLeaving: () => false, fetchFn });
    });
    await firstText;
    reply.cancel();
    expect(await reply.settled).toBeNull();
    await closed; // the request really was cut off, not left running
  });

  it("keeps nothing when the chat closes before the app answers", async () => {
    const fetchFn = await startRoute(() => {
      // never answers
    });
    const reply = sendMessage(message(), { onText: () => {}, isLeaving: () => false, fetchFn });
    setTimeout(() => reply.cancel(), 50);
    expect(await reply.settled).toBeNull();
    await closed;
  });

  it("keeps nothing when the chat closes while the app's refusal is read", async () => {
    const fetchFn = await startRoute((_req, res) => {
      res.writeHead(502, { "content-type": "application/json" });
      res.write('{"error": "Janus can'); // the rest never comes
    });
    const reply = sendMessage(message(), { onText: () => {}, isLeaving: () => false, fetchFn });
    setTimeout(() => reply.cancel(), 50);
    expect(await reply.settled).toBeNull();
  });

  it("shows the app's refusal as an error", async () => {
    const fetchFn = await startRoute((_req, res) => {
      res.writeHead(503, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Janus isn't set up for this app yet." }));
    });
    const reply = sendMessage(message(), { onText: () => {}, isLeaving: () => false, fetchFn });
    expect(await reply.settled).toEqual({ text: "Janus isn't set up for this app yet.", error: true });
  });
});
