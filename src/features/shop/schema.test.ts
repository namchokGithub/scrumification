import { expect, test } from "vitest";
import { z } from "zod";
import { shopItemInputSchema } from "./schema";

const common = {
  name: " ขนม ",
  description: "",
  type: "common",
  price: "50",
  stock: "9",
  dailyLimit: "",
  saleStartTime: "",
  saleEndTime: "",
  saleStartDate: "",
  saleEndDate: "",
};
const errorsOf = (input: unknown) =>
  z.flattenError(shopItemInputSchema.safeParse(input).error!).fieldErrors as Record<string, string[]>;

test("common drops irrelevant fields and gets its image", () => {
  expect(shopItemInputSchema.parse(common)).toEqual({
    name: "ขนม",
    description: null,
    type: "common",
    price: 50,
    imagePath: "/images/items/common.png",
    stock: null,
    dailyLimit: null,
    saleStartTime: null,
    saleEndTime: null,
    saleStartDate: null,
    saleEndDate: null,
  });
});

test("daily needs limit and a valid sale window", () => {
  const daily = { ...common, type: "daily", dailyLimit: "3", saleStartTime: "12:00", saleEndTime: "13:00" };
  expect(shopItemInputSchema.parse(daily)).toMatchObject({
    dailyLimit: 3,
    saleStartTime: "12:00:00",
    saleEndTime: "13:00:00",
    stock: null,
    imagePath: "/images/items/daily.png",
  });
  expect(errorsOf({ ...daily, dailyLimit: "" }).dailyLimit).toEqual(["กรุณากรอกจำนวนต่อวัน"]);
  expect(errorsOf({ ...daily, saleStartTime: "" }).saleStartTime).toEqual(["กรุณากรอกช่วงเวลาขาย"]);
  expect(errorsOf({ ...daily, saleEndTime: "11:00" }).saleEndTime).toEqual(["เวลาสิ้นสุดต้องหลังเวลาเริ่ม"]);
  expect(errorsOf({ ...daily, saleStartDate: "2026-12-05", saleEndDate: "2026-12-01" }).saleEndDate).toEqual([
    "วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม",
  ]);
  expect(errorsOf({ ...daily, saleStartDate: "2026-02-30" }).saleStartDate).toBeDefined();
});

test("special needs stock (0 allowed)", () => {
  expect(shopItemInputSchema.parse({ ...common, type: "special", stock: "0" })).toMatchObject({
    stock: 0,
    imagePath: "/images/items/special.png",
  });
  expect(errorsOf({ ...common, type: "special", stock: "" }).stock).toEqual(["กรุณากรอกสต็อก"]);
  expect(errorsOf({ ...common, type: "special", stock: "-1" }).stock).toBeDefined();
});

test("price must be a whole number 1–100000", () => {
  for (const price of ["0", "1.5", "", "100001", "abc"]) {
    expect(shopItemInputSchema.safeParse({ ...common, price }).success).toBe(false);
  }
});

test("a chosen preset image is kept; an unknown path is refused; blank falls back to the type's image", () => {
  expect(shopItemInputSchema.parse({ ...common, imagePath: "/images/items/special.png" }).imagePath).toBe(
    "/images/items/special.png",
  );
  expect(errorsOf({ ...common, imagePath: "/etc/passwd" }).imagePath).toEqual(["กรุณาเลือกรูปไอเทม"]);
  expect(errorsOf({ ...common, imagePath: "https://example.com/x.png" }).imagePath).toEqual(["กรุณาเลือกรูปไอเทม"]);
  expect(shopItemInputSchema.parse({ ...common, imagePath: "" }).imagePath).toBe("/images/items/common.png");
});
