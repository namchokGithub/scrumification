import { expect, test } from "vitest";
import { activeHref } from "./menu";

test("activeHref picks the longest matching prefix and treats / as exact", () => {
  const hrefs = ["/", "/teams", "/teams/3", "/admin"];
  expect(activeHref("/", hrefs)).toBe("/");
  expect(activeHref("/teams", hrefs)).toBe("/teams");
  expect(activeHref("/teams/3", hrefs)).toBe("/teams/3");
  expect(activeHref("/teams/5", hrefs)).toBe("/teams");
  expect(activeHref("/admin/users", hrefs)).toBe("/admin");
  expect(activeHref("/teamsx", hrefs)).toBeUndefined();
  expect(activeHref("/shop", hrefs)).toBeUndefined();
});
