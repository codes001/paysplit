import { describe, expect, it } from "vitest";
import { nextPayday, toLagosISODate } from "./dates";

const iso = (d: Date) => d.toISOString().slice(0, 10);

describe("nextPayday (PRD FR-08)", () => {
  it("returns this month's payday if it hasn't passed", () => {
    expect(iso(nextPayday(28, new Date("2026-12-08T10:00:00Z")))).toBe("2026-12-28");
  });
  it("rolls to next month (and year) once passed", () => {
    expect(iso(nextPayday(5, new Date("2026-12-08T10:00:00Z")))).toBe("2027-01-05");
  });
  it("uses the last day of a short month", () => {
    expect(iso(nextPayday(31, new Date("2027-02-03T10:00:00Z")))).toBe("2027-02-28");
    expect(iso(nextPayday(31, new Date("2028-02-03T10:00:00Z")))).toBe("2028-02-29");
  });
  it("treats payday itself as still upcoming", () => {
    expect(iso(nextPayday(8, new Date("2026-12-08T10:00:00Z")))).toBe("2026-12-08");
  });
  it("uses Lagos time near midnight UTC", () => {
    // 23:30 UTC on the 7th is already 00:30 on the 8th in Lagos
    expect(toLagosISODate(new Date("2026-12-07T23:30:00Z"))).toBe("2026-12-08");
  });
});
