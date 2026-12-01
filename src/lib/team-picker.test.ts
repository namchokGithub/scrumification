import { expect, test } from "vitest";
import { parseTeamId, pickViewTeam } from "./team-picker";

const teams = [
  { id: 11, name: "มกุล 0", displayOrder: 0, color: "#000", imagePath: "/a.png" },
  { id: 12, name: "มกุล 1", displayOrder: 1, color: "#000", imagePath: "/b.png" },
];

test("parseTeamId accepts only positive 32-bit integer ids", () => {
  expect(parseTeamId("12")).toBe(12);
  expect(parseTeamId(["12", "11"])).toBe(12);
  for (const bad of [undefined, "", "abc", "1e3", "-1", "0", "1.5", "99999999999999999999", "2147483648"]) {
    expect(parseTeamId(bad)).toBeNull();
  }
  expect(parseTeamId("2147483647")).toBe(2147483647);
});

test("players and mentors are pinned to their team; PO/admin pick with ?team", () => {
  expect(pickViewTeam({ id: 1, role: "player", teamId: 11 }, teams, "12")?.id).toBe(11);
  expect(pickViewTeam({ id: 1, role: "mentor", teamId: 12 }, teams, "11")?.id).toBe(12);
  expect(pickViewTeam({ id: 1, role: "product_owner", teamId: null }, teams, "12")?.id).toBe(12);
  expect(pickViewTeam({ id: 1, role: "scrum_master", teamId: null }, teams, "99999999999999999999")?.id).toBe(11);
});
