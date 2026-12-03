import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { DEFAULT_TEAM_COLORS, TEAM_IMAGES } from "./identity";

test("every team badge exists in public/ and every team has a color", () => {
  for (const path of TEAM_IMAGES) expect(existsSync(join(process.cwd(), "public", path)), path).toBe(true);
  expect(DEFAULT_TEAM_COLORS).toHaveLength(TEAM_IMAGES.length);
  for (const c of DEFAULT_TEAM_COLORS) expect(c).toMatch(/^#[0-9a-f]{6}$/);
});
