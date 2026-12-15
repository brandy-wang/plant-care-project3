import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { addDays, daysBetween } from "./dates";

const isoDate = fc
  .date({ min: new Date("1990-01-01T00:00:00Z"), max: new Date("2100-12-31T00:00:00Z"), noInvalidDate: true })
  .map((d) => d.toISOString().slice(0, 10));

describe("calendar date helpers — addDays / daysBetween", () => {
  it("adds days within a month", () => {
    expect(addDays("2026-12-14", 3)).toBe("2026-12-17");
  });

  it("crosses a year boundary", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-01-02", -3)).toBe("2026-12-30");
  });

  it("knows Feb 29 in leap years (2028, 2000) and not in 2027 or 2100", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2000-02-28", 1)).toBe("2000-02-29");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2100-02-28", 1)).toBe("2100-03-01");
  });

  it("adding zero days returns the same date", () => {
    expect(addDays("2026-03-08", 0)).toBe("2026-03-08");
  });

  it("counts days between dates, across a leap year", () => {
    expect(daysBetween("2026-12-14", "2026-12-17")).toBe(3);
    expect(daysBetween("2026-12-17", "2026-12-14")).toBe(-3);
    expect(daysBetween("2028-01-01", "2029-01-01")).toBe(366);
    expect(daysBetween("2027-01-01", "2028-01-01")).toBe(365);
  });

  it("is not thrown off by daylight-saving changes (US spring forward 2026-03-08)", () => {
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
  });

  it("property: daysBetween(a, addDays(a, n)) === n", () => {
    fc.assert(
      fc.property(isoDate, fc.integer({ min: -2000, max: 2000 }), (a, n) => {
        expect(daysBetween(a, addDays(a, n))).toBe(n);
      }),
    );
  });
});
