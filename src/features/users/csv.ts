import { parse } from "csv-parse/sync";
import { createUserSchema } from "./schema";

import { MAX_IMPORT_ROWS } from "./csv-limits";

export { FILE_TOO_LARGE, MAX_IMPORT_BYTES, MAX_IMPORT_ROWS } from "./csv-limits";

import type { CsvRowError } from "@/lib/errors";

export type { CsvRowError };
export type ImportCandidate = {
  row: number;
  name: string;
  username: string;
  password: string;
  position: string | null;
  teamId: number | null;
};
type TeamRef = { id: number; name: string; displayOrder: number };
type Record = { record: string[]; info: { lines: number } };

const fail = (message: string) => ({ ok: false as const, errors: [{ row: 0, message }] });

/**
 * Parses an import file (`name, username, password, code, team`; header optional) and validates
 * every row without touching the DB. Row numbers are file line numbers, so admins can find them.
 */
export function parseUserCsv(
  text: string,
  teams: TeamRef[],
): { ok: true; rows: ImportCandidate[] } | { ok: false; errors: CsvRowError[] } {
  let records: Record[];
  try {
    records = parse(text, {
      bom: true,
      relax_column_count: true,
      skip_empty_lines: true,
      // Excel/Sheets export cleared rows as ",,,,"
      skip_records_with_empty_values: true,
      trim: true,
      info: true,
    }) as unknown as Record[];
  } catch {
    return fail("อ่านไฟล์ CSV ไม่ได้");
  }
  if (records[0]?.record[0]?.toLowerCase() === "name") records = records.slice(1);
  if (records.length === 0) return fail("ไม่มีข้อมูลในไฟล์");
  if (records.length > MAX_IMPORT_ROWS) return fail(`นำเข้าได้ครั้งละไม่เกิน ${MAX_IMPORT_ROWS} คน`);

  const errors: CsvRowError[] = [];
  const rows: ImportCandidate[] = [];
  const seen = new Map<string, number>();

  for (const { record, info } of records) {
    const row = info.lines;
    if (record.length < 3 || record.length > 5) {
      errors.push({ row, message: "ต้องมี 3–5 คอลัมน์: name, username, password, code, team" });
      continue;
    }
    const [name, username, password, code = "", teamValue = ""] = record;
    let teamId: number | null = null;
    if (teamValue !== "") {
      const team = /^\d$/.test(teamValue)
        ? teams.find((t) => t.displayOrder === Number(teamValue))
        : teams.find((t) => t.name === teamValue);
      if (!team) {
        errors.push({ row, message: `ไม่พบทีม ${teamValue}` });
        continue;
      }
      teamId = team.id;
    }
    const parsed = createUserSchema.safeParse({ name, username, password, role: "player", teamId, position: code });
    if (!parsed.success) {
      errors.push({ row, message: parsed.error.issues[0].message });
      continue;
    }
    const firstRow = seen.get(parsed.data.username);
    if (firstRow !== undefined) {
      errors.push({ row, message: `ชื่อผู้ใช้ ${parsed.data.username} ซ้ำกับแถว ${firstRow}` });
      continue;
    }
    seen.set(parsed.data.username, row);
    rows.push({
      row,
      name: parsed.data.name,
      username: parsed.data.username,
      password: parsed.data.password,
      position: parsed.data.position,
      teamId,
    });
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, rows };
}

/** Decodes an uploaded file as UTF-8 (BOM stripped); returns null if it isn't valid UTF-8 (e.g. TIS-620). */
export function decodeUtf8(bytes: ArrayBuffer | Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}
