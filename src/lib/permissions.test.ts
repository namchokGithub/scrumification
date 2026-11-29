import { describe, expect, test } from "vitest";
import type { Role } from "@/db/schema";
import {
  assertAdmin,
  canActOnTeam,
  canCheckIn,
  canViewLeaderboard,
  canViewReports,
  canViewTeamPrivate,
  type Actor,
} from "./permissions";

const a = (role: Role, teamId: number | null = null): Actor => ({ id: 1, role, teamId });

describe("permissions", () => {
  test.each([
    ["scrum_master", null, 5, true],
    ["administrator", null, 5, true],
    ["mentor", 5, 5, true],
    ["mentor", 4, 5, false],
    ["player", 5, 5, true],
    ["player", null, 5, false],
    ["product_owner", null, 5, false],
  ] as const)("canActOnTeam(%s team %s → %s) = %s", (role, own, target, expected) => {
    expect(canActOnTeam(a(role, own), target)).toBe(expected);
  });

  test("product_owner can view any team privately but player only own", () => {
    expect(canViewTeamPrivate(a("product_owner"), 3)).toBe(true);
    expect(canViewTeamPrivate(a("player", 2), 3)).toBe(false);
    expect(canViewTeamPrivate(a("player", 3), 3)).toBe(true);
  });

  test("reports: admin and product_owner only", () => {
    expect(canViewReports(a("product_owner"))).toBe(true);
    expect(canViewReports(a("mentor", 1))).toBe(false);
  });

  test("assertAdmin throws FORBIDDEN for mentor", () => {
    expect(() => assertAdmin(a("mentor", 1))).toThrow(expect.objectContaining({ code: "FORBIDDEN" }));
  });

  test.each([
    ["scrum_master", null, 5, true],
    ["administrator", null, 5, true],
    ["mentor", 5, 5, true],
    ["mentor", 4, 5, false],
    ["player", 5, 5, false],
    ["product_owner", null, 5, false],
  ] as const)("canCheckIn(%s team %s → %s) = %s", (role, own, target, expected) => {
    expect(canCheckIn({ id: 1, role, teamId: own }, target)).toBe(expected);
  });
});

test.each([
  ["player", 1, false, false],
  ["mentor", 1, false, false],
  ["product_owner", null, false, false],
  ["scrum_master", null, false, true],
  ["administrator", null, false, true],
  ["player", 1, true, true],
  ["product_owner", null, true, true],
] as const)("canViewLeaderboard(%s team %s, visible %s) = %s", (role, teamId, visible, expected) => {
  expect(canViewLeaderboard({ id: 1, role, teamId }, visible)).toBe(expected);
});
