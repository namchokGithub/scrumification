import { expect, test } from "vitest";
import { normalizeUsername } from "./username";

test("normalizes case and whitespace", () => {
  expect(normalizeUsername("  Demo-Player ")).toBe("demo-player");
});
