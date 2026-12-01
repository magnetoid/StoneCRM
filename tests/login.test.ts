import { describe, expect, it } from "vitest";
import { safeNext } from "../web/lib/auth/gate.ts";

describe("where signing in leads", () => {
  it("goes to the dashboard unless asked for a page on this site", () => {
    for (const value of [
      undefined,
      "",
      "dashboard",
      "//evil.example",
      "/\\evil.example",
      "https://evil.example",
      "/login",
      "/login?next=/x",
      // Browsers drop tabs and line breaks from an address, which would turn these into //evil.example.
      "/\t/evil.example",
      "/\n/evil.example",
    ]) {
      expect(safeNext(value), String(value)).toBe("/dashboard");
    }
  });

  it("returns to the page the person asked for", () => {
    expect(safeNext("/janus")).toBe("/janus");
    expect(safeNext("/?spec=karaolis")).toBe("/?spec=karaolis");
  });
});
