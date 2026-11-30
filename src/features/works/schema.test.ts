import { expect, test } from "vitest";
import { z } from "zod";
import { workInputSchema } from "./schema";

test("trims the work name", () => {
  expect(workInputSchema.parse({ name: "  ระบบจองห้อง  " })).toEqual({ name: "ระบบจองห้อง" });
});

test("blank and too long names are rejected", () => {
  expect(z.flattenError(workInputSchema.safeParse({ name: "   " }).error!).fieldErrors.name).toEqual(["กรุณากรอกชื่องาน"]);
  expect(z.flattenError(workInputSchema.safeParse({ name: "ก".repeat(256) }).error!).fieldErrors.name).toEqual([
    "ชื่องานยาวเกิน 255 ตัวอักษร",
  ]);
});
