import { expect, test } from "vitest";
import { z } from "zod";
import { achievementInputSchema } from "./schema";

const base = { name: " เข้าร่วมครบ ", detail: "", points: "50", kind: "activity", activityId: "3" };

test("coerces form strings", () => {
  expect(achievementInputSchema.parse(base)).toEqual({
    name: "เข้าร่วมครบ",
    detail: null,
    points: 50,
    kind: "activity",
    activityId: 3,
  });
});

test("activity kind needs an activity; special must not have one", () => {
  const r = achievementInputSchema.safeParse({ ...base, activityId: "" });
  expect(z.flattenError(r.error!).fieldErrors.activityId).toEqual(["กรุณาเลือกกิจกรรม"]);
  const s = achievementInputSchema.safeParse({ ...base, kind: "special" });
  expect(z.flattenError(s.error!).fieldErrors.activityId).toEqual(["รางวัลพิเศษต้องไม่ผูกกับกิจกรรม"]);
  expect(achievementInputSchema.parse({ ...base, kind: "special", activityId: "" })).toMatchObject({
    activityId: null,
  });
});

test("points must be a whole number from 1 to 100000", () => {
  for (const points of ["0", "-1", "1.5", "abc", "100001", ""]) {
    expect(achievementInputSchema.safeParse({ ...base, points }).success).toBe(false);
  }
  expect(achievementInputSchema.safeParse({ ...base, points: 100000 }).success).toBe(true);
});

test("name is required", () => {
  const r = achievementInputSchema.safeParse({ ...base, name: "   " });
  expect(z.flattenError(r.error!).fieldErrors.name).toEqual(["กรุณากรอกชื่อ achievement"]);
});
