// Today in Sydney, where the company works, so "days waiting" and "this month" match the office's
// calendar, whatever time zone the server runs in.

export function todayInSydney(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(new Date());
}
