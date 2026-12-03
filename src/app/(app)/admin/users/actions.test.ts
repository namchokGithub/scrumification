import { beforeEach, expect, test, vi } from "vitest";
import type { CurrentUser } from "@/features/auth/service";

// C-m2: the CSV import action must check the session and role before it looks at the upload.
const session = vi.hoisted(() => ({ user: null as CurrentUser | null }));
vi.mock("@/lib/session", () => ({ getCurrentUser: async () => session.user }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/features/users/service", () => ({
  createUser: vi.fn(),
  updateUser: vi.fn(),
  setUserActive: vi.fn(),
  deleteUser: vi.fn(),
  importUsersCsv: vi.fn(async () => ({ created: 1 })),
}));

const { importUsersCsvAction } = await import("./actions");
const { importUsersCsv } = await import("@/features/users/service");

const person = (role: CurrentUser["role"]): CurrentUser => ({
  id: 1,
  role,
  teamId: role === "mentor" ? 1 : null,
  name: "x",
  username: "x",
  isProtected: false,
});
const form = (file?: File) => {
  const fd = new FormData();
  if (file) fd.set("file", file);
  return fd;
};
// Invalid on every count (not .csv, not UTF-8), so any file check would fail first if it ran first.
const badFile = new File([new Uint8Array([0xff, 0xfe, 0x00])], "users.xlsx");

beforeEach(() => {
  session.user = null;
  vi.mocked(importUsersCsv).mockClear();
});

test("no session: asks to log in again, file untouched", async () => {
  await expect(importUsersCsvAction(null, form(badFile))).resolves.toEqual({ ok: false, error: "กรุณาเข้าสู่ระบบใหม่" });
});

test("non-admins are refused before the file is checked", async () => {
  for (const role of ["player", "mentor", "product_owner"] as const) {
    session.user = person(role);
    await expect(importUsersCsvAction(null, form(badFile))).resolves.toMatchObject({
      ok: false,
      error: "คุณไม่มีสิทธิ์ทำรายการนี้",
    });
    await expect(importUsersCsvAction(null, form())).resolves.toMatchObject({ error: "คุณไม่มีสิทธิ์ทำรายการนี้" });
  }
  expect(importUsersCsv).not.toHaveBeenCalled();
});

test("admins get the file checks, then the import", async () => {
  session.user = person("scrum_master");
  await expect(importUsersCsvAction(null, form())).resolves.toMatchObject({ error: "กรุณาเลือกไฟล์ CSV" });
  await expect(importUsersCsvAction(null, form(badFile))).resolves.toMatchObject({ error: "ไฟล์ต้องเป็นนามสกุล .csv" });
  const ok = new File(["name,username,password\n"], "users.csv");
  await expect(importUsersCsvAction(null, form(ok))).resolves.toEqual({ ok: true, data: { created: 1 } });
  expect(importUsersCsv).toHaveBeenCalledOnce();
});
