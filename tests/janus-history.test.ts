import { describe, expect, it } from "vitest";
import { STORAGE_KEY, clearHistory, loadHistory, newSessionId, saveHistory, type ChatMessage } from "../web/lib/janus/history.ts";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
    items,
  };
}

const SESSION = "0b6f7c1e-2d4a-4c55-9f1e-5c3a2b1d0e9f";
const MESSAGES: ChatMessage[] = [
  { id: "m1", role: "person", text: "How tall can it be at Rookwood?", hadPicture: true },
  { id: "m2", role: "janus", text: "I can't read jobs yet.\nThe editor shows the checks." },
  { id: "m3", role: "janus", text: "Janus can't be reached at http://127.0.0.1:8643.", error: true },
];

describe("chat history", () => {
  it("keeps a conversation", () => {
    const storage = memoryStorage();
    saveHistory(storage, SESSION, MESSAGES);
    expect(loadHistory(storage)).toEqual({ sessionId: SESSION, messages: MESSAGES });
    clearHistory(storage);
    expect(loadHistory(storage)).toBeNull();
  });

  it("keeps text only, never the picture itself", () => {
    const storage = memoryStorage();
    const shown = { ...MESSAGES[0], pictureUrl: "blob:http://localhost:3007/abc" } as ChatMessage;
    saveHistory(storage, SESSION, [shown]);
    expect(storage.items.get(STORAGE_KEY)).not.toContain("blob:");
    expect(loadHistory(storage)?.messages).toEqual([MESSAGES[0]]);
  });

  it("forgets a broken or old record", () => {
    for (const raw of [
      "not json",
      JSON.stringify({ messages: MESSAGES }),
      JSON.stringify({ sessionId: "a\nb", messages: MESSAGES }),
      JSON.stringify({ sessionId: SESSION, messages: [{ id: "m1", role: "robot", text: "x" }] }),
      JSON.stringify({ sessionId: SESSION, messages: "none" }),
    ]) {
      const storage = memoryStorage();
      storage.setItem(STORAGE_KEY, raw);
      expect(loadHistory(storage), raw).toBeNull();
    }
  });

  it("starts a fresh conversation id", () => {
    const a = newSessionId();
    const b = newSessionId();
    expect(a).not.toBe(b);
    for (const id of [a, b]) expect(id).toMatch(/^[A-Za-z0-9-]{1,64}$/);
  });
});
