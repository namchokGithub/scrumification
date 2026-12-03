import { z } from "zod";
import { isRealDate } from "@/features/activities/schema";
import { ITEM_IMAGE, isItemImage } from "./images";

export { ITEM_IMAGE };

export type { ShopItemType } from "./images";


const empty = (v: unknown) => v === "" || v === null || v === undefined;

/** "" / null → null; otherwise a whole number >= min. */
const optionalInt = (min: number, message: string) =>
  z.unknown().transform((v, ctx) => {
    if (empty(v)) return null;
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isInteger(n) || n < min) {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    return n;
  });

const optionalTime = z.unknown().transform((v, ctx) => {
  if (empty(v)) return null;
  if (typeof v !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v)) {
    ctx.addIssue({ code: "custom", message: "เวลาไม่ถูกต้อง" });
    return z.NEVER;
  }
  return v.length === 5 ? `${v}:00` : v;
});

const optionalDate = z.unknown().transform((v, ctx) => {
  if (empty(v)) return null;
  if (typeof v !== "string" || !isRealDate(v)) {
    ctx.addIssue({ code: "custom", message: "วันที่ไม่ถูกต้อง" });
    return z.NEVER;
  }
  return v;
});

const PRICE_MSG = "ราคาต้องเป็นจำนวนเต็ม 1–100000";

export const shopItemInputSchema = z
  .object({
    name: z
      .string({ error: "กรุณากรอกชื่อไอเทม" })
      .trim()
      .min(1, "กรุณากรอกชื่อไอเทม")
      .max(200, "ชื่อไอเทมยาวเกินไป"),
    description: z
      .string()
      .nullish()
      .transform((v) => v?.trim() || null)
      .refine((v) => v === null || v.length <= 1000, "รายละเอียดยาวเกินไป"),
    type: z.enum(["common", "daily", "special"], { message: "กรุณาเลือกประเภท" }),
    // Only preset images: the value lands in <img src>, so arbitrary paths or URLs are refused.
    imagePath: z
      .string()
      .nullish()
      .transform((v) => v?.trim() || null)
      .refine((v) => v === null || isItemImage(v), "กรุณาเลือกรูปไอเทม"),
    price: z.coerce.number({ message: PRICE_MSG }).int(PRICE_MSG).min(1, PRICE_MSG).max(100000, PRICE_MSG),
    stock: optionalInt(0, "สต็อกต้องเป็นจำนวนเต็มตั้งแต่ 0"),
    dailyLimit: optionalInt(1, "จำนวนต่อวันต้องเป็นจำนวนเต็มตั้งแต่ 1"),
    saleStartTime: optionalTime,
    saleEndTime: optionalTime,
    saleStartDate: optionalDate,
    saleEndDate: optionalDate,
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.type === "special" && v.stock === null) issue("stock", "กรุณากรอกสต็อก");
    if (v.type === "daily") {
      if (v.dailyLimit === null) issue("dailyLimit", "กรุณากรอกจำนวนต่อวัน");
      if (v.saleStartTime === null) issue("saleStartTime", "กรุณากรอกช่วงเวลาขาย");
      if (v.saleEndTime === null) issue("saleEndTime", "กรุณากรอกช่วงเวลาขาย");
      if (v.saleStartTime && v.saleEndTime && v.saleStartTime >= v.saleEndTime) {
        issue("saleEndTime", "เวลาสิ้นสุดต้องหลังเวลาเริ่ม");
      }
      if (v.saleStartDate && v.saleEndDate && v.saleStartDate > v.saleEndDate) {
        issue("saleEndDate", "วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม");
      }
    }
  })
  // Fields that don't belong to the type are dropped, matching the shop_items_type_fields CHECK.
  .transform((v) => ({
    name: v.name,
    description: v.description,
    type: v.type,
    price: v.price,
    imagePath: v.imagePath ?? ITEM_IMAGE[v.type],
    stock: v.type === "special" ? v.stock : null,
    dailyLimit: v.type === "daily" ? v.dailyLimit : null,
    saleStartTime: v.type === "daily" ? v.saleStartTime : null,
    saleEndTime: v.type === "daily" ? v.saleEndTime : null,
    saleStartDate: v.type === "daily" ? v.saleStartDate : null,
    saleEndDate: v.type === "daily" ? v.saleEndDate : null,
  }));

export type ShopItemInput = z.output<typeof shopItemInputSchema>;
