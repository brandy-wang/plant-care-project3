import { expect, it } from "vitest";
import { todayIn } from "./today";

it("gives the calendar date in the owner's time zone, not UTC", () => {
  const lateEveningInCalifornia = new Date("2026-12-16T06:30:00Z"); // 22:30 on 15 Dec in Los Angeles
  expect(todayIn("America/Los_Angeles", lateEveningInCalifornia)).toBe("2026-12-15");
  expect(todayIn("UTC", lateEveningInCalifornia)).toBe("2026-12-16");
});
