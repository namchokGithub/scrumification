import type { Role } from "@/db/schema";
import { DomainError } from "./errors";

export type Actor = { id: number; role: Role; teamId: number | null };

export function isAdmin(actor: Actor): boolean {
  return actor.role === "scrum_master" || actor.role === "administrator";
}

function isTeamMember(actor: Actor, teamId: number): boolean {
  return (actor.role === "player" || actor.role === "mentor") && actor.teamId === teamId;
}

/** Buy and request item use. Check-in uses canCheckIn. */
export function canActOnTeam(actor: Actor, teamId: number): boolean {
  return isAdmin(actor) || isTeamMember(actor, teamId);
}

/** Balance, inventory, achievements. */
export function canViewTeamPrivate(actor: Actor, teamId: number): boolean {
  return isAdmin(actor) || actor.role === "product_owner" || isTeamMember(actor, teamId);
}

export function canViewReports(actor: Actor): boolean {
  return isAdmin(actor) || actor.role === "product_owner";
}

export function assertAdmin(actor: Actor): void {
  if (!isAdmin(actor)) throw new DomainError("FORBIDDEN", "คุณไม่มีสิทธิ์ทำรายการนี้");
}

/** Check-in: admins and the mentor of that team. Players and product owners cannot. */
export function canCheckIn(actor: Actor, teamId: number): boolean {
  return isAdmin(actor) || (actor.role === "mentor" && actor.teamId === teamId);
}

/** Leaderboard (ranking, rank on Home): admins always; everyone else only while it's visible. */
export function canViewLeaderboard(actor: Actor, visible: boolean): boolean {
  return isAdmin(actor) || visible === true;
}
