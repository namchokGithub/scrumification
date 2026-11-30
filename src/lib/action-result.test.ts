import { expect, test } from "vitest";
import { toActionError } from "./action-result";
import { CsvImportError } from "./errors";

test("CSV import errors become per-row field errors", () => {
  expect(toActionError(new CsvImportError([{ row: 3, message: "ซ้ำ" }, { row: 5, message: "ผิด" }]))).toEqual({
    ok: false,
    error: "ไฟล์มีข้อผิดพลาด 2 แถว",
    fieldErrors: { csv: ["แถว 3: ซ้ำ", "แถว 5: ผิด"] },
  });
  expect(toActionError(new CsvImportError([{ row: 0, message: "ไม่มีข้อมูลในไฟล์" }]))).toMatchObject({
    error: "ไม่มีข้อมูลในไฟล์",
    fieldErrors: { csv: ["ไม่มีข้อมูลในไฟล์"] },
  });
});
