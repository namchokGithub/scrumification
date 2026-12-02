import { expect, test } from "vitest";
import { orderByWindow, windowState } from "./window";

test("windowState compares HH:MM:SS times inclusively", () => {
  expect(windowState({ startTime: "08:30:00", endTime: "09:30:00" }, "08:29:59")).toBe("upcoming");
  expect(windowState({ startTime: "08:30:00", endTime: "09:30:00" }, "08:30:00")).toBe("open");
  expect(windowState({ startTime: "08:30:00", endTime: "09:30:00" }, "09:30:00")).toBe("open");
  expect(windowState({ startTime: "08:30:00", endTime: "09:30:00" }, "09:30:01")).toBe("closed");
});

test("orderByWindow puts open, then upcoming, then closed; keeps start-time order within each", () => {
  const a = (name: string, startTime: string, endTime: string) => ({ name, startTime, endTime });
  const list = [a("เช้า", "08:00:00", "09:00:00"), a("ทั้งวัน", "00:00:00", "23:59:59"), a("บ่าย", "13:00:00", "15:00:00"), a("สาย", "10:00:00", "12:00:00")];
  expect(orderByWindow(list, "10:30:00").map((x) => [x.name, x.state])).toEqual([
    ["ทั้งวัน", "open"],
    ["สาย", "open"],
    ["บ่าย", "upcoming"],
    ["เช้า", "closed"],
  ]);
});
