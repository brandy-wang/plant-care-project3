/** "2026-12-16" → "Dec 16" (the date as written, no time-zone shift). Display only. */
export function shortDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}
