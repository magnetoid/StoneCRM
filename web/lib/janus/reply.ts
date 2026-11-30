// What the chat shows, and keeps, for Janus's reply once the request is over.

export const NO_SERVER = "The app couldn't reach its own server. Check the connection and try again.";
export const EMPTY_REPLY = "(Janus sent an empty reply.)";

export type ReplyEnd = {
  /** The reply text so far, or the app's error message when Janus refused. */
  text: string;
  /** done: the stream finished. refused: the app answered with an error. lost: the request failed. */
  outcome: "done" | "refused" | "lost";
  /** The page is being reloaded or closed. */
  leaving: boolean;
};

/**
 * The reply to show and keep, or null when leaving the page cut the request off. A reload
 * cancels the request; that is not a lost connection, so nothing is shown or kept, and the
 * reload brings back the conversation as of the last finished reply.
 */
export function settleReply({ text, outcome, leaving }: ReplyEnd): { text: string; error?: true } | null {
  if (outcome === "done") return { text: text || EMPTY_REPLY };
  if (outcome === "refused") return { text, error: true };
  if (leaving) return null;
  return { text: text ? `${text}\n\n${NO_SERVER}` : NO_SERVER, error: true };
}
