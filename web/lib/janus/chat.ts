// Server-side: passes a chat message to the app's own Janus and streams the reply text back.
// Janus's key stays here. The browser only ever gets the reply text or an error message.

export type ChatInput = {
  sessionId: string;
  text: string;
  picture?: { type: string; bytes: Uint8Array };
};

export type JanusConfig = { url: string; apiKey?: string };

/** Added to a reply that ended before Janus said it was finished. */
export const CUT_OFF = "\n\n(The reply stopped before it finished.)";

/** Where the app's own Janus is. Never the owner's personal Janus on port 8642. */
export function janusConfig(env: Record<string, string | undefined> = process.env): JanusConfig {
  const url = (env.JANUS_URL?.trim() || "http://127.0.0.1:8643").replace(/\/+$/, "");
  const apiKey = env.JANUS_API_KEY?.trim() || undefined;
  return { url, apiKey };
}

/** The Chat Completions request: the app's instructions, then the person's message. */
export function janusRequestBody(input: ChatInput, instructions: string) {
  const content = input.picture
    ? [
        { type: "text", text: input.text },
        {
          type: "image_url",
          image_url: {
            url: `data:${input.picture.type};base64,${Buffer.from(input.picture.bytes).toString("base64")}`,
          },
        },
      ]
    : input.text;
  return {
    model: "janus-agent",
    stream: true,
    messages: [
      { role: "system", content: instructions },
      { role: "user", content },
    ],
  };
}

/**
 * The reply text from Janus's event stream. Other events, such as janus.tool.progress, are
 * skipped. Returns true when the stream ended with `data: [DONE]`.
 */
export async function* replyText(body: ReadableStream<Uint8Array>): AsyncGenerator<string, boolean> {
  const decoder = new TextDecoder();
  let buffer = "";
  for await (const bytes of body) {
    buffer += decoder.decode(bytes, { stream: true }).replace(/\r\n/g, "\n");
    let end: number;
    while ((end = buffer.indexOf("\n\n")) >= 0) {
      const event = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      let name = "message";
      const data: string[] = [];
      for (const line of event.split("\n")) {
        if (line.startsWith("event:")) name = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
      }
      if (name !== "message" || data.length === 0) continue;
      const payload = data.join("\n");
      if (payload === "[DONE]") return true;
      try {
        const content = JSON.parse(payload)?.choices?.[0]?.delta?.content;
        if (typeof content === "string" && content) yield content;
      } catch {
        // Not a chunk this page shows.
      }
    }
  }
  return false;
}

const json = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { "cache-control": "no-store" } });

/** Sends one message to Janus and returns the response for the browser. */
export async function forwardChat(
  input: ChatInput,
  config: JanusConfig,
  instructions: string,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  if (!config.apiKey) return json(503, "Janus isn't set up for this app yet.");

  let answer: Response;
  try {
    answer = await fetchFn(`${config.url}/v1/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        "X-Janus-Session-Id": input.sessionId,
      },
      body: JSON.stringify(janusRequestBody(input, instructions)),
    });
  } catch {
    return json(502, `Janus can't be reached at ${config.url}.`);
  }

  if (!answer.ok || !answer.body) {
    let message = answer.statusText || "no reason given";
    try {
      const body = await answer.json();
      if (typeof body?.error?.message === "string") message = body.error.message;
    } catch {
      // Keep the status text.
    }
    return json(502, `Janus refused the request (${answer.status}): ${message}`);
  }

  const replies = replyText(answer.body);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await replies.next();
        if (!next.done) {
          controller.enqueue(encoder.encode(next.value));
          return;
        }
        if (!next.value) controller.enqueue(encoder.encode(CUT_OFF));
      } catch {
        controller.enqueue(encoder.encode(CUT_OFF));
      }
      controller.close();
    },
    async cancel() {
      await replies.return(false);
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
