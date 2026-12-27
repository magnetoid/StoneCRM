// The account log: one JSON line per event on the server's output, which Coolify keeps and shows.
// Who signed in, who was refused, which accounts were made or changed. Never a password, a link or a
// token: only the names below are written, and anything else passed in is dropped.

const KEPT = ["email", "by", "role", "reason"] as const;

export type LogFields = Partial<Record<(typeof KEPT)[number], string>>;

export function logLine(event: string, fields: Record<string, string | undefined>, at: Date = new Date()): string {
  const kept: Record<string, string> = {};
  for (const key of KEPT) {
    const value = fields[key];
    if (typeof value === "string" && value) kept[key] = value.trim().toLowerCase().slice(0, 200);
  }
  return JSON.stringify({ at: at.toISOString(), log: "account", event, ...kept });
}

export function logEvent(event: string, fields: Record<string, string | undefined> = {}): void {
  console.log(logLine(event, fields));
}
