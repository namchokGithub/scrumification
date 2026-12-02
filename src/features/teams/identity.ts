/** Team badges (from src/assets/images/MakulScrum-{n}.png) and their default colors, by display order. */
export const TEAM_IMAGES = Array.from({ length: 10 }, (_, n) => `/images/teams/makul-${n}.png`);

// Taken from each badge: cyan, orange, pink, green, purple, blue, red, gold, violet, turquoise.
export const DEFAULT_TEAM_COLORS = [
  "#06b6d4", "#f97316", "#ec4899", "#22c55e", "#a855f7",
  "#3b82f6", "#ef4444", "#eab308", "#7c3aed", "#14b8a6",
] as const;
