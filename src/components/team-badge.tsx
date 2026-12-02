import Image from "next/image";
import { cn } from "@/lib/utils";

/** A team's animal badge with a soft glow in the team color. Decorative: pair it with the team name. */
export function TeamBadge({
  team,
  size = 32,
  className,
}: {
  team: { imagePath: string; color: string };
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src={team.imagePath}
      alt=""
      width={size}
      height={size}
      className={cn("shrink-0 object-contain", className)}
      style={{ width: size, height: size, filter: `drop-shadow(0 0 ${Math.max(2, size / 12)}px ${team.color}80)` }}
    />
  );
}

/** A small dot in the team color, for compact team lists. */
export function TeamDot({ color }: { color: string }) {
  return <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}
