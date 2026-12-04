import { describe, expect, it } from "vitest";
import { numberIn, tween } from "../web/lib/count.ts";

describe("counting a headline figure up", () => {
  it("ends on the figure exactly", () => {
    for (const value of ["$837,140", "7", "12 days", "None", "Nothing", "0", "1,204.5 m"]) {
      expect(tween(value, 1), value).toBe(value);
    }
  });

  it("starts from nothing and keeps what is around the number", () => {
    expect(tween("$837,140", 0)).toBe("$0");
    expect(tween("12 days", 0)).toBe("0 days");
  });

  it("keeps the thousands separators and the decimals on the way", () => {
    expect(tween("$837,140", 0.5)).toBe("$418,570");
    expect(tween("1,204.5 m", 0.5)).toBe("602.3 m");
    expect(tween("41", 0.5)).toBe("21");
  });

  it("counts from the figure that was there before", () => {
    expect(tween("40", 0.5, 20)).toBe("30");
    expect(tween("$1,000", 0.5, 3_000)).toBe("$2,000");
  });

  it("leaves a figure that doesn't start with a number as it is", () => {
    expect(tween("None", 0.3)).toBe("None");
    expect(tween("Due any day", 0.3)).toBe("Due any day");
    expect(tween("Next due Fri 18 Dec", 0.3)).toBe("Next due Fri 18 Dec");
  });

  it("reads the number a figure starts with", () => {
    expect(numberIn("$837,140")).toBe(837_140);
    expect(numberIn("12 days")).toBe(12);
    expect(numberIn("None")).toBeUndefined();
  });
});
