import { expect, test } from "vitest";
import { createUserSchema, updateUserSchema } from "./schema";

const valid = {
  name: "ทดสอบ",
  username: "  New.User ",
  password: "password1",
  role: "player",
  teamId: null,
  position: "",
};

test("normalizes username and empty position", () => {
  expect(createUserSchema.parse(valid)).toMatchObject({ username: "new.user", position: null });
});
test("mentor requires team", () => {
  const r = createUserSchema.safeParse({ ...valid, role: "mentor", teamId: null });
  expect(r.success).toBe(false);
  expect(r.error!.flatten().fieldErrors.teamId).toBeDefined();
});
test("product_owner must not have team", () => {
  expect(createUserSchema.safeParse({ ...valid, role: "product_owner", teamId: 3 }).success).toBe(false);
});
test("password at least 8 chars on create, optional on update", () => {
  expect(createUserSchema.safeParse({ ...valid, password: "short" }).success).toBe(false);
  expect(updateUserSchema.safeParse({ ...valid, password: "" }).success).toBe(true);
  expect(updateUserSchema.safeParse({ ...valid, password: "short" }).success).toBe(false);
});
test("username charset", () => {
  expect(createUserSchema.safeParse({ ...valid, username: "มกุล" }).success).toBe(false);
});
test("teamId coerces form strings", () => {
  expect(createUserSchema.parse({ ...valid, teamId: "3" }).teamId).toBe(3);
  expect(createUserSchema.parse({ ...valid, teamId: "" }).teamId).toBeNull();
});
test("password max 72 UTF-8 bytes (bcrypt limit)", () => {
  const thai25 = "ก".repeat(25); // 75 bytes
  expect(createUserSchema.safeParse({ ...valid, password: thai25 }).success).toBe(false);
  expect(updateUserSchema.safeParse({ ...valid, password: thai25 }).success).toBe(false);
  expect(createUserSchema.safeParse({ ...valid, password: "ก".repeat(24) }).success).toBe(true);
});

test("C-m1: a password of only spaces is refused on create and update", () => {
  const blank = "         ";
  for (const schema of [createUserSchema, updateUserSchema]) {
    const r = schema.safeParse({ ...valid, password: blank });
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.message)).toContain("รหัสผ่านต้องไม่เป็นช่องว่างล้วน");
  }
  // Spaces inside a real password are fine.
  expect(createUserSchema.safeParse({ ...valid, password: "pass word" }).success).toBe(true);
});
