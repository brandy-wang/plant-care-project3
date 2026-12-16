import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  dayLengthHours,
  dayOfYear,
  DEFAULT_LATITUDE_DEG,
  estimateDli,
  FOOT_CANDLES,
  LUX_PER_FOOT_CANDLE,
  WINDOW_DIRECTIONS,
  WINDOW_DISTANCE_LABELS,
  WINDOW_DISTANCES,
  type WindowDirection,
  type WindowDistance,
} from "./window-light";

const BOSTON_LATITUDE_DEG = 42.4;

describe("AC3 — dayOfYear from an ISO date", () => {
  it("counts from 1 on 1 January", () => {
    expect(dayOfYear("2026-01-01")).toBe(1);
    expect(dayOfYear("2026-03-20")).toBe(79);
    expect(dayOfYear("2026-06-21")).toBe(172);
    expect(dayOfYear("2026-12-21")).toBe(355);
    expect(dayOfYear("2026-12-31")).toBe(365);
  });

  it("handles leap years", () => {
    expect(dayOfYear("2028-03-01")).toBe(61);
    expect(dayOfYear("2028-12-31")).toBe(366);
  });

  it("rejects malformed or impossible dates, naming isoDate", () => {
    expect(() => dayOfYear("2026-13-01")).toThrow(RangeError);
    expect(() => dayOfYear("2026-02-30")).toThrow(/isoDate/);
    expect(() => dayOfYear("21/12/2026")).toThrow(/isoDate/);
    expect(() => dayOfYear("2026-12-21T00:00:00Z")).toThrow(/isoDate/);
    expect(() => dayOfYear("x2026-12-21")).toThrow(/isoDate/);
  });
});

describe("AC3 — day length (FAO-56 eqs 24, 25, 34)", () => {
  // Unrounded FAO-56 values at 42.4° N (docs/research/window-dli.md worked values: 8.9 h / ~12 h / 15.1 h).
  it("Boston: 8.9 h on 21 Dec, ~12 h at the March equinox, 15.1 h on 21 Jun", () => {
    expect(dayLengthHours(BOSTON_LATITUDE_DEG, 355)).toBeCloseTo(8.891, 3);
    expect(dayLengthHours(BOSTON_LATITUDE_DEG, 79)).toBeCloseTo(11.914, 3);
    expect(dayLengthHours(BOSTON_LATITUDE_DEG, 79)).toBeCloseTo(12, 0);
    expect(dayLengthHours(BOSTON_LATITUDE_DEG, 172)).toBeCloseTo(15.109, 3);
  });

  it("is 12 h at the equator all year", () => {
    expect(dayLengthHours(0, 1)).toBeCloseTo(12, 10);
    expect(dayLengthHours(0, 200)).toBeCloseTo(12, 10);
  });

  it("mirrors between hemispheres", () => {
    expect(dayLengthHours(-BOSTON_LATITUDE_DEG, 355)).toBeCloseTo(24 - dayLengthHours(BOSTON_LATITUDE_DEG, 355), 10);
  });

  it("rejects latitudes outside ±66° and days outside 1–366", () => {
    expect(() => dayLengthHours(66.1, 100)).toThrow(/latitudeDeg/);
    expect(() => dayLengthHours(-67, 100)).toThrow(RangeError);
    expect(() => dayLengthHours(40, 0)).toThrow(/dayOfYear/);
    expect(() => dayLengthHours(40, 367)).toThrow(/dayOfYear/);
    expect(() => dayLengthHours(Number.NaN, 100)).toThrow(/latitudeDeg/);
  });

  it("property: day length is within [0, 24] h", () => {
    fc.assert(
      fc.property(fc.double({ min: -66, max: 66, noNaN: true }), fc.integer({ min: 1, max: 366 }), (lat, day) => {
        const h = dayLengthHours(lat, day);
        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThanOrEqual(24);
      }),
    );
  });
});

describe("AC3 — window direction × distance foot-candle table (docs/research/window-dli.md)", () => {
  it("has 8 directions and 4 distance bands with UI labels", () => {
    expect(WINDOW_DIRECTIONS).toEqual(["N", "NE", "E", "SE", "S", "SW", "W", "NW"]);
    expect(WINDOW_DISTANCES).toEqual(["sill", "near", "mid", "far"]);
    expect(WINDOW_DISTANCES.map((d) => WINDOW_DISTANCE_LABELS[d])).toEqual([
      "On the sill",
      "About 1 m",
      "2–3 m",
      "Further away",
    ]);
  });

  it("uses the research table's foot-candles exactly", () => {
    const row = (dir: WindowDirection) => WINDOW_DISTANCES.map((d) => FOOT_CANDLES[dir][d]);
    expect(row("S")).toEqual([1500, 300, 150, 75]);
    expect(row("SE")).toEqual([670, 210, 105, 55]);
    expect(row("SW")).toEqual([670, 210, 105, 55]);
    expect(row("E")).toEqual([300, 150, 75, 40]);
    expect(row("W")).toEqual([300, 150, 75, 40]);
    expect(row("NE")).toEqual([210, 105, 55, 25]);
    expect(row("NW")).toEqual([210, 105, 55, 25]);
    expect(row("N")).toEqual([150, 75, 40, 20]);
    expect(LUX_PER_FOOT_CANDLE).toBe(10.764);
  });

  it("defaults to the San Francisco Bay Area", () => {
    expect(DEFAULT_LATITUDE_DEG).toBe(37.4);
  });
});

describe("AC3/AC4 — estimateDli from a window, shown as a ½×–2× range", () => {
  // Unrounded: 1500 fc × 10.764 / 54 × 8.891 h × 3600 / 1e6. The research table prints 9.8, which its own
  // formula does not reproduce (see the PR); its equinox column (12.9 at 12 h) does.
  it("Boston south sill on 21 Dec ≈ 9.57 mol/m²/day", () => {
    const e = estimateDli({
      direction: "S",
      distance: "sill",
      latitudeDeg: BOSTON_LATITUDE_DEG,
      isoDate: "2026-12-21",
    });
    expect(e.dli).toBeCloseTo(9.571, 3);
    expect(e.hours).toBeCloseTo(8.891, 3);
    expect(e.source).toBe("window");
  });

  it("Boston east and west at 1 m at the equinox ≈ 1.3 mol/m²/day", () => {
    for (const direction of ["E", "W"] as const) {
      const e = estimateDli({ direction, distance: "near", latitudeDeg: BOSTON_LATITUDE_DEG, isoDate: "2026-03-20" });
      expect(e.dli).toBeCloseTo(1.3, 1);
      expect(e.dli).toBeCloseTo(1.2824, 4);
    }
  });

  it("reports the range as half to double the estimate", () => {
    const e = estimateDli({
      direction: "S",
      distance: "sill",
      latitudeDeg: BOSTON_LATITUDE_DEG,
      isoDate: "2026-12-21",
    });
    expect(e.low).toBeCloseTo(e.dli / 2, 10);
    expect(e.high).toBeCloseTo(e.dli * 2, 10);
  });

  it("rejects unknown directions or distances", () => {
    const base = { latitudeDeg: 40, isoDate: "2026-06-21" };
    expect(() => estimateDli({ ...base, direction: "UP" as WindowDirection, distance: "sill" })).toThrow(/direction/);
    expect(() => estimateDli({ ...base, direction: "S", distance: "roof" as WindowDistance })).toThrow(/distance/);
    expect(() => estimateDli({ ...base, direction: "S", distance: "sill", isoDate: "soon" })).toThrow(/isoDate/);
  });

  const direction = fc.constantFrom(...WINDOW_DIRECTIONS);
  const distance = fc.constantFrom(...WINDOW_DISTANCES);
  const latitude = fc.double({ min: -66, max: 66, noNaN: true });
  const northernLatitude = fc.double({ min: 0, max: 66, noNaN: true });
  const isoDate = fc
    .record({ month: fc.integer({ min: 1, max: 12 }), day: fc.integer({ min: 1, max: 28 }) })
    .map(({ month, day }) => `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);

  it("property: a south window is never darker than a north one (northern hemisphere)", () => {
    fc.assert(
      fc.property(distance, northernLatitude, isoDate, (dist, lat, date) => {
        const s = estimateDli({ direction: "S", distance: dist, latitudeDeg: lat, isoDate: date });
        const n = estimateDli({ direction: "N", distance: dist, latitudeDeg: lat, isoDate: date });
        expect(s.dli).toBeGreaterThanOrEqual(n.dli);
      }),
    );
  });

  it("property: closer to the window is never darker, for every direction", () => {
    fc.assert(
      fc.property(direction, latitude, isoDate, (dir, lat, date) => {
        const dlis = WINDOW_DISTANCES.map(
          (dist) => estimateDli({ direction: dir, distance: dist, latitudeDeg: lat, isoDate: date }).dli,
        );
        for (let i = 1; i < dlis.length; i++) expect(dlis[i - 1]).toBeGreaterThanOrEqual(dlis[i]);
      }),
    );
  });

  it("property: a longer day is never darker", () => {
    fc.assert(
      fc.property(direction, distance, latitude, isoDate, isoDate, (dir, dist, lat, a, b) => {
        const ea = estimateDli({ direction: dir, distance: dist, latitudeDeg: lat, isoDate: a });
        const eb = estimateDli({ direction: dir, distance: dist, latitudeDeg: lat, isoDate: b });
        const [longer, shorter] = ea.hours >= eb.hours ? [ea, eb] : [eb, ea];
        expect(longer.dli).toBeGreaterThanOrEqual(shorter.dli);
      }),
    );
  });

  it("property: 0 ≤ low ≤ dli ≤ high", () => {
    fc.assert(
      fc.property(direction, distance, latitude, isoDate, (dir, dist, lat, date) => {
        const e = estimateDli({ direction: dir, distance: dist, latitudeDeg: lat, isoDate: date });
        expect(e.low).toBeGreaterThanOrEqual(0);
        expect(e.low).toBeLessThanOrEqual(e.dli);
        expect(e.dli).toBeLessThanOrEqual(e.high);
      }),
    );
  });
});

describe("AC3 — southern hemisphere: the sunny side is north", () => {
  const melbourneSummer = { latitudeDeg: -37.4, isoDate: "2026-12-21" } as const;

  it("a north sill at 37.4° S in December gets the south-sill foot-candles", () => {
    // 1500 fc × 10.764 / 54 × 14.580 h × 3600 / 1e6
    const e = estimateDli({ ...melbourneSummer, direction: "N", distance: "sill" });
    expect(e.hours).toBeCloseTo(14.58, 2);
    expect(e.dli).toBeCloseTo(15.694, 3);
  });

  it.each([
    ["N", "S"],
    ["S", "N"],
    ["NE", "SE"],
    ["SE", "NE"],
    ["NW", "SW"],
    ["SW", "NW"],
    ["E", "E"],
    ["W", "W"],
  ] as const)("%s window in the south uses the northern %s row", (direction, northernEquivalent) => {
    for (const distance of WINDOW_DISTANCES) {
      const { dli, hours } = estimateDli({ ...melbourneSummer, direction, distance });
      const expected = (FOOT_CANDLES[northernEquivalent][distance] * LUX_PER_FOOT_CANDLE * hours * 3600) / 54 / 1e6;
      expect(dli).toBeCloseTo(expected, 10);
    }
  });

  it("does not swap at the equator", () => {
    const eq = { latitudeDeg: 0, isoDate: "2026-06-21" } as const;
    expect(estimateDli({ ...eq, direction: "S", distance: "sill" }).dli).toBeGreaterThan(
      estimateDli({ ...eq, direction: "N", distance: "sill" }).dli,
    );
  });

  it("property: a north window is never darker than a south one (southern hemisphere)", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...WINDOW_DISTANCES),
        fc.double({ min: -66, max: -0.001, noNaN: true }),
        fc.integer({ min: 1, max: 28 }),
        (dist, lat, day) => {
          const isoDate = `2026-07-${String(day).padStart(2, "0")}`;
          const n = estimateDli({ direction: "N", distance: dist, latitudeDeg: lat, isoDate });
          const s = estimateDli({ direction: "S", distance: dist, latitudeDeg: lat, isoDate });
          expect(n.dli).toBeGreaterThanOrEqual(s.dli);
        },
      ),
    );
  });
});

describe("AC3 — a phone lux reading overrides the window table", () => {
  const bayAreaJune = { latitudeDeg: DEFAULT_LATITUDE_DEG, isoDate: "2026-06-21" } as const;

  it("uses dliFromLux(luxReading, day length) and marks the source", () => {
    // 20 000 lux / 54 × 14.580 h × 3600 / 1e6
    const e = estimateDli({ ...bayAreaJune, direction: "N", distance: "far", luxReading: 20_000 });
    expect(e.source).toBe("lux");
    expect(e.hours).toBeCloseTo(14.58, 2);
    expect(e.dli).toBeCloseTo(19.4406, 4);
    expect(e.low).toBeCloseTo(e.dli / 2, 10);
    expect(e.high).toBeCloseTo(e.dli * 2, 10);
  });

  it("a reading of 0 lux means no light, not 'use the table'", () => {
    expect(estimateDli({ ...bayAreaJune, direction: "S", distance: "sill", luxReading: 0 })).toMatchObject({
      dli: 0,
      source: "lux",
    });
  });

  it("rejects readings outside 0–200 000 lux, naming luxReading", () => {
    const base = { ...bayAreaJune, direction: "S", distance: "sill" } as const;
    expect(() => estimateDli({ ...base, luxReading: -1 })).toThrow(/luxReading/);
    expect(() => estimateDli({ ...base, luxReading: 200_001 })).toThrow(RangeError);
    expect(() => estimateDli({ ...base, luxReading: Number.NaN })).toThrow(/luxReading/);
  });

  it("property: with a reading, direction and distance do not matter", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...WINDOW_DIRECTIONS),
        fc.constantFrom(...WINDOW_DISTANCES),
        fc.double({ min: 0, max: 200_000, noNaN: true }),
        (direction, distance, luxReading) => {
          const e = estimateDli({ ...bayAreaJune, direction, distance, luxReading });
          const ref = estimateDli({ ...bayAreaJune, direction: "S", distance: "sill", luxReading });
          expect(e.dli).toBe(ref.dli);
        },
      ),
    );
  });
});
