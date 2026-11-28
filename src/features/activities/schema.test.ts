import { expect, test } from "vitest";
import { z } from "zod";
import { activityInputSchema } from "./schema";

const valid = {
  name: " Daily Scrum ",
  startDate: "2026-11-27",
  endDate: "2026-11-30",
  startTime: "08:00",
  endTime: "10:00:00",
};

test("normalizes name and times", () => {
  expect(activityInputSchema.parse(valid)).toEqual({
    name: "Daily Scrum",
    startDate: "2026-11-27",
    endDate: "2026-11-30",
    startTime: "08:00:00",
    endTime: "10:00:00",
  });
});
test("rejects impossible date", () => {
  expect(activityInputSchema.safeParse({ ...valid, startDate: "2026-02-30" }).success).toBe(false);
});
test("rejects end date before start date", () => {
  const r = activityInputSchema.safeParse({ ...valid, endDate: "2026-11-26" });
  expect(r.success).toBe(false);
  expect(z.flattenError(r.error!).fieldErrors.endDate).toBeDefined();
});
test("rejects end time not after start time", () => {
  expect(activityInputSchema.safeParse({ ...valid, endTime: "08:00" }).success).toBe(false);
});
test("single-day activity is allowed", () => {
  expect(activityInputSchema.safeParse({ ...valid, endDate: "2026-11-27" }).success).toBe(true);
});
test("rejects bad time and empty name", () => {
  expect(activityInputSchema.safeParse({ ...valid, startTime: "25:00" }).success).toBe(false);
  expect(activityInputSchema.safeParse({ ...valid, name: "  " }).success).toBe(false);
});
