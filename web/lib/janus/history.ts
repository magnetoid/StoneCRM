// The chat page keeps its conversation in the browser's localStorage, text only, so a reload
// brings it back. Janus keeps its own copy under the same conversation id.

export const STORAGE_KEY = "monument-janus-chat";

export type ChatMessage = {
  id: string;
  role: "person" | "janus";
  text: string;
  /** The person sent a picture with this message. The picture itself is never stored. */
  hadPicture?: boolean;
  /** This is an error the app showed in Janus's place. */
  error?: boolean;
};

const SESSION_ID = /^[A-Za-z0-9-]{1,64}$/;

export function newSessionId(): string {
  return crypto.randomUUID();
}

/** Only the fields worth keeping: drops anything else, such as a picture's object URL. */
function keep(m: ChatMessage): ChatMessage {
  const out: ChatMessage = { id: m.id, role: m.role, text: m.text };
  if (m.hadPicture) out.hadPicture = true;
  if (m.error) out.error = true;
  return out;
}

function isMessage(m: unknown): m is ChatMessage {
  const x = m as ChatMessage;
  return (
    typeof x === "object" && x !== null &&
    typeof x.id === "string" &&
    (x.role === "person" || x.role === "janus") &&
    typeof x.text === "string"
  );
}

export function loadHistory(
  storage: Pick<Storage, "getItem">,
): { sessionId: string; messages: ChatMessage[] } | null {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (typeof data?.sessionId !== "string" || !SESSION_ID.test(data.sessionId)) return null;
    if (!Array.isArray(data.messages) || !data.messages.every(isMessage)) return null;
    return { sessionId: data.sessionId, messages: data.messages.map(keep) };
  } catch {
    return null;
  }
}

export function saveHistory(storage: Pick<Storage, "setItem">, sessionId: string, messages: ChatMessage[]): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ sessionId, messages: messages.map(keep) }));
  } catch {
    // Storage is full or blocked: the conversation still works, it just won't survive a reload.
  }
}

export function clearHistory(storage: Pick<Storage, "removeItem">): void {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}
