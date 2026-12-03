// Counting a headline figure up: "$837,140" passes through "$418,570" on its way. Only a figure that
// starts with its number (after an optional "$") counts; "None" or "Due any day" stay as they are.

const LEADING = /^(\$?)(\d[\d,]*(?:\.\d+)?)(.*)$/s;

/** The number a figure starts with: 837140 for "$837,140", 12 for "12 days". */
export function numberIn(text: string): number | undefined {
  const match = LEADING.exec(text);
  return match ? Number(match[2].replace(/,/g, "")) : undefined;
}

/**
 * The figure part-way through counting: its number moved `progress` (0 to 1) of the way from `from`,
 * written the way the figure writes it (thousands separators, decimals). At 1 it is the figure itself.
 */
export function tween(text: string, progress: number, from = 0): string {
  const match = LEADING.exec(text);
  if (!match || progress >= 1) return text;
  const [, before, digits, after] = match;
  const to = Number(digits.replace(/,/g, ""));
  const decimals = digits.split(".")[1]?.length ?? 0;
  const now = from + (to - from) * Math.max(0, progress);
  const written = now.toLocaleString("en-AU", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: digits.includes(","),
  });
  return `${before}${written}${after}`;
}
