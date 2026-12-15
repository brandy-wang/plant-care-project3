/** The app's default time zone (owners are in the SF Bay Area for now). */
export const DEFAULT_TIME_ZONE = "America/Los_Angeles";

/** Today's calendar date ("YYYY-MM-DD") in `timeZone`. Call only in request-time code. */
export function todayIn(timeZone: string = DEFAULT_TIME_ZONE, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
