import { describe, expect, test } from "vitest";
import { addDays, bangkokDate, bangkokTime } from "./time";

describe("time helpers", () => {
  test("bangkokDate rolls over at 17:00 UTC", () => {
    expect(bangkokDate(new Date("2026-11-28T16:59:59Z"))).toBe("2026-11-28");
    expect(bangkokDate(new Date("2026-11-28T17:00:00Z"))).toBe("2026-11-29");
  });
  test("bangkokTime is 24h Bangkok time", () => {
    expect(bangkokTime(new Date("2026-11-28T17:30:05Z"))).toBe("00:30:05");
    expect(bangkokTime(new Date("2026-11-28T06:00:00Z"))).toBe("13:00:00");
    expect(bangkokTime(new Date("2026-11-28T17:00:00Z"))).toBe("00:00:00");
  });
  test("addDays crosses month and year", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});
