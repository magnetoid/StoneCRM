// Matching typed words against a record's fields, for the search boxes and the menu's jump-to box.

/** Lower case, no accents (đ is d), single spaces: "  Šarić " and "saric" are the same. */
export const fold = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/đ/g, "d").replace(/\s+/g, " ").trim();

/** Whether every typed word is somewhere in the fields. Nothing typed matches everything. */
export function matches(query: string, fields: readonly (string | undefined)[]): boolean {
  const words = fold(query).split(" ").filter(Boolean);
  if (!words.length) return true;
  const hay = fields.map((f) => fold(f ?? ""));
  return words.every((w) => hay.some((h) => h.includes(w)));
}

/** The `q` an address carries, as one trimmed string of at most 80 characters. Anything else is no search. */
export const cleanQuery = (q: unknown): string => (typeof q === "string" ? q.trim().slice(0, 80) : "");
