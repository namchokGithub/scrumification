import { expect, test } from "vitest";
import { safeCallbackPath } from "./callback-path";

test("keeps only a same-site path and query", () => {
  expect(safeCallbackPath("/shop?team=3")).toBe("/shop?team=3");
  expect(safeCallbackPath("http://localhost:3000/reports/activities?from=2026-12-01")).toBe("/reports/activities?from=2026-12-01");
  expect(safeCallbackPath("https://evil.example/steal")).toBe("/steal"); // host dropped: stays on this site
});

test("falls back to / for missing, protocol-relative or login paths", () => {
  for (const bad of [undefined, null, "", "//evil.example", "/\\evil.example", "/login", "/login?x=1", "javascript:alert(1)"]) {
    expect(safeCallbackPath(bad)).toBe("/");
  }
});
