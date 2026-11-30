export type DomainErrorCode = "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT" | "PROTECTED";

export class DomainError extends Error {
  constructor(
    public code: DomainErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export type CsvRowError = { row: number; message: string };

/** A rejected CSV import: nothing was saved; `errors` lists every problem by file line (0 = whole file). */
export class CsvImportError extends DomainError {
  constructor(public errors: CsvRowError[]) {
    super(
      "VALIDATION",
      errors.length === 1 && errors[0].row === 0 ? errors[0].message : `ไฟล์มีข้อผิดพลาด ${errors.length} แถว`,
    );
    this.name = "CsvImportError";
  }
}
