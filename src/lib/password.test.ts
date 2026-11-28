import { expect, test } from "vitest";
import { hashPassword, verifyPassword } from "./password";

test("hash verifies and rejects wrong password", async () => {
  const h = await hashPassword("demo1234");
  expect(h).toMatch(/^\$2[aby]\$10\$/);
  expect(await verifyPassword("demo1234", h)).toBe(true);
  expect(await verifyPassword("wrong", h)).toBe(false);
});

test("verifies legacy $2y$ hashes", async () => {
  const h = (await hashPassword("abc")).replace(/^\$2[ab]\$/, "$2y$");
  expect(await verifyPassword("abc", h)).toBe(true);
});
