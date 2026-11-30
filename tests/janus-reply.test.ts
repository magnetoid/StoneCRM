import { describe, expect, it } from "vitest";
import { EMPTY_REPLY, NO_SERVER, settleReply } from "../web/lib/janus/reply.ts";

describe("settling Janus's reply", () => {
  it("keeps a finished reply", () => {
    expect(settleReply({ text: "The base is 150 mm.", outcome: "done", leaving: false })).toEqual({ text: "The base is 150 mm." });
    expect(settleReply({ text: "", outcome: "done", leaving: false })).toEqual({ text: EMPTY_REPLY });
  });

  it("shows the app's message when Janus refused", () => {
    expect(settleReply({ text: "Janus isn't set up for this app yet.", outcome: "refused", leaving: false })).toEqual({
      text: "Janus isn't set up for this app yet.",
      error: true,
    });
  });

  it("says the connection was lost, keeping what arrived", () => {
    expect(settleReply({ text: "", outcome: "lost", leaving: false })).toEqual({ text: NO_SERVER, error: true });
    expect(settleReply({ text: "Line 1", outcome: "lost", leaving: false })).toEqual({ text: `Line 1\n\n${NO_SERVER}`, error: true });
  });

  it("drops a reply cut off by leaving the page", () => {
    // A reload or a closed tab cancels the request. That is not a lost connection,
    // so nothing is shown or kept: the reload brings back the last finished reply.
    expect(settleReply({ text: "Line 1", outcome: "lost", leaving: true })).toBeNull();
    expect(settleReply({ text: "", outcome: "lost", leaving: true })).toBeNull();
    expect(settleReply({ text: "Done.", outcome: "done", leaving: true })).toEqual({ text: "Done." });
  });
});
