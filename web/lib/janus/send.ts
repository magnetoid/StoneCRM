// Sends one chat message to the app's own route and streams Janus's reply. The chat calls
// cancel() when it closes (the person moved to another page in the app): that stops the
// request, and nothing is shown or kept, the same as when the page is reloaded.

import { settleReply, type ReplyEnd } from "./reply.ts";

export type Settled = { text: string; error?: true } | null;

export type SendOptions = {
  /** Called with the whole reply so far each time more of it arrives. */
  onText: (text: string) => void;
  /** Whether the page is being reloaded or closed. */
  isLeaving: () => boolean;
  fetchFn?: typeof fetch;
};

export type Sending = {
  /** The reply to show and keep, or null when the chat or the page went away first. */
  settled: Promise<Settled>;
  cancel(): void;
};

export function sendMessage(form: FormData, { onText, isLeaving, fetchFn = fetch }: SendOptions): Sending {
  const controller = new AbortController();

  const settled = (async (): Promise<Settled> => {
    let text = "";
    let outcome: ReplyEnd["outcome"] = "done";
    try {
      const res = await fetchFn("/api/janus/chat", { method: "POST", body: form, signal: controller.signal });
      if (!res.ok || !res.body) {
        outcome = "refused";
        text = `Janus didn't answer (${res.status}).`;
        try {
          const body = await res.json();
          if (typeof body?.error === "string") text = body.error;
        } catch {
          // Keep the status.
        }
      } else {
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          text += value;
          onText(text);
        }
      }
    } catch {
      outcome = "lost";
    }
    if (controller.signal.aborted) return null;
    return settleReply({ text, outcome, leaving: isLeaving() });
  })();

  return { settled, cancel: () => controller.abort() };
}
