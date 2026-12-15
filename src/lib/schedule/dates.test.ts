import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { addDays, addMonths, daysBetween } from "./dates";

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

describe("calendar date helpers — addMonths", () => {
  it("keeps the day of month when it exists", () => {
    expect(addMonths("2026-12-14", 1)).toBe("2027-01-14");
    expect(addMonths("2026-03-15", 6)).toBe("2026-09-15");
  });

  it("clamps to the last day of a shorter month", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-08-31", 1)).toBe("2026-09-30");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
  });

  it("rolls over year boundaries in both directions", () => {
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
    expect(addMonths("2027-01-15", -2)).toBe("2026-11-15");
    expect(addMonths("2026-05-01", 24)).toBe("2028-05-01");
  });

  it("Feb 29 plus 12 months lands on Feb 28 in a common year", () => {
    expect(addMonths("2028-02-29", 12)).toBe("2029-02-28");
  });

  it("adding zero months returns the same date", () => {
    expect(addMonths("2026-12-14", 0)).toBe("2026-12-14");
  });

  it("property: result is always a valid date in the target month, never past the original day", () => {
    fc.assert(
      fc.property(isoDate, fc.integer({ min: -60, max: 60 }), (a, n) => {
        const out = addMonths(a, n);
        const [y, m, d] = [Number(a.slice(0, 4)), Number(a.slice(5, 7)), Number(a.slice(8, 10))];
        const monthIndex = y * 12 + (m - 1) + n;
        expect(Number(out.slice(0, 4)) * 12 + Number(out.slice(5, 7)) - 1).toBe(monthIndex);
        expect(Number(out.slice(8, 10))).toBeLessThanOrEqual(d);
        expect(addDays(out, 0)).toBe(out);
      }),
    );
  });
});

describe("calendar date helpers — input validation", () => {
  it.each(["2026-02-30", "2026-13-01", "2026-1-5", "14/12/2026", "2026-12-14T10:00:00Z", "", "not a date"])(
    "rejects %j with a RangeError naming the format",
    (bad) => {
      expect(() => addDays(bad, 1)).toThrow(RangeError);
      expect(() => addDays(bad, 1)).toThrow(/YYYY-MM-DD/);
      expect(() => addMonths(bad, 1)).toThrow(/YYYY-MM-DD/);
      expect(() => daysBetween("2026-12-14", bad)).toThrow(/YYYY-MM-DD/);
    },
  );

  it("rejects a non-integer day or month count", () => {
    expect(() => addDays("2026-12-14", 1.5)).toThrow(RangeError);
    expect(() => addMonths("2026-12-14", Number.NaN)).toThrow(RangeError);
  });
});
