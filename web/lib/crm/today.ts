// Today in Sydney, where the company works, so "days waiting" and "this month" match the office's
// calendar, whatever time zone the server runs in.

const SYDNEY_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" });

/** The day it is in Sydney at that moment, as "YYYY-MM-DD". */
export const dayInSydney = (moment: Date) => SYDNEY_DAY.format(moment);

export function todayInSydney(): string {
  return dayInSydney(new Date());
}
