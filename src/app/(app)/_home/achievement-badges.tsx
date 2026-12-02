import { CalendarCheckIcon, ChevronRightIcon, LockIcon, TrophyIcon } from "lucide-react";
import { Points } from "@/components/points";
import type { TeamAchievement } from "@/features/points/queries";
import { cn } from "@/lib/utils";

function Badge({ a, earned }: { a: TeamAchievement; earned: boolean }) {
  const Icon = earned ? (a.kind === "special" ? TrophyIcon : CalendarCheckIcon) : LockIcon;
  return (
    <li
      className={cn(
        "flex gap-3 rounded-xl border p-3",
        earned ? "border-reward/40 bg-reward-soft" : "border-dashed bg-card text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full",
          earned ? "bg-reward text-white shadow-[0_0_12px_var(--reward)]" : "bg-muted",
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-start justify-between gap-2">
          <span className={cn("font-medium", earned && "text-foreground")}>{a.name}</span>
          {earned && (
            <span className="shrink-0 rounded-full bg-background/70 px-2 text-sm font-semibold tabular-nums">
              ×{a.count}
            </span>
          )}
        </div>
        {a.detail && <p className="line-clamp-2 text-xs text-muted-foreground">{a.detail}</p>}
        {earned && <Points value={a.earned} className="text-sm font-medium" />}
      </div>
    </li>
  );
}

/** Achievements as a collection: earned ones up front, the rest folded away as locked badges. */
export function AchievementBadges({ achievements }: { achievements: TeamAchievement[] }) {
  const earned = achievements.filter((a) => a.count > 0);
  const locked = achievements.filter((a) => a.count <= 0);
  const grid = "grid gap-2 sm:grid-cols-2 lg:grid-cols-3";
  return (
    <section aria-labelledby="team-achievements" className="flex flex-col gap-3">
      <h2 id="team-achievements" className="text-lg font-semibold">
        Achievement ของทีม{" "}
        <span className="ml-2 text-sm font-normal text-muted-foreground">
          {earned.length}/{achievements.length}
        </span>
      </h2>
      {earned.length === 0 ? (
        <p className="text-sm text-muted-foreground">ยังไม่ได้ Achievement</p>
      ) : (
        <ul className={grid}>
          {earned.map((a) => (
            <Badge key={a.achievementId} a={a} earned />
          ))}
        </ul>
      )}
      {locked.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-sm text-muted-foreground [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon aria-hidden className="size-4 transition-transform group-open:rotate-90" />
            ยังไม่ได้ ({locked.length})
          </summary>
          <ul className={cn(grid, "mt-2")}>
            {locked.map((a) => (
              <Badge key={a.achievementId} a={a} earned={false} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
