/** Formats a stored numeric(12,4) amount as a whole number, rounding half away from zero. */
export function formatPoints(amount: string): string {
  const n = Number(amount);
  const rounded = Math.sign(n) * Math.round(Math.abs(n));
  return (rounded === 0 ? 0 : rounded).toLocaleString("en-US");
}
