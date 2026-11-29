import { expect, test } from "vitest";
import { z } from "zod";
import { individualAwardInputSchema } from "./schema";

test("trims and turns an empty detail into null", () => {
  expect(individualAwardInputSchema.parse({ name: " ผู้นำ ", detail: "  " })).toEqual({ name: "ผู้นำ", detail: null });
});

test("name is required", () => {
  const r = individualAwardInputSchema.safeParse({ name: "  ", detail: "" });
  expect(z.flattenError(r.error!).fieldErrors.name).toEqual(["กรุณากรอกชื่อรางวัล"]);
});
