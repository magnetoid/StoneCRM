// The ids people read and addresses carry: a letter for the kind of record and its running number.
// J job, C client, L lead, S stock item, F factory or other supplier.

export type IdPrefix = "J" | "C" | "L" | "S" | "F";

/** The largest number the database's columns hold. */
const MAX_NUMBER = 2_147_483_647;

/** 12 → "J-0012": four digits at least. */
export const shown = (prefix: IdPrefix, n: number) => `${prefix}-${String(n).padStart(4, "0")}`;

/** "J-0012" → 12. Null unless the id is exactly that prefix, a dash and four or more digits a record could have. */
export function numberOf(prefix: IdPrefix, id: string): number | null {
  const digits = new RegExp(`^${prefix}-(\\d{4,})$`).exec(id)?.[1];
  const n = Number(digits);
  return digits && n <= MAX_NUMBER ? n : null;
}
