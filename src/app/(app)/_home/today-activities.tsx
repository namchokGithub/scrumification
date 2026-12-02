import Link from "next/link";
import { CheckIcon } from "lucide-react";
import { ActivityStatePill } from "@/components/activity-state-pill";
import type { ActivitySummary, CheckInEntry } from "@/features/activities/queries";
import { orderByWindow } from "@/features/activities/window";

type Props = {
  activities: ActivitySummary[];
  /** HH:MM:SS, Bangkok. */
  now: string;
  /** Today's check-ins and players of the team shown on Home; absent when there is no team. */
  team?: { checkIns: CheckInEntry[]; playerIds: number[] };
  /** The signed-in player, when Home shows their own team. */
  selfId?: number;
};

export function TodayActivities({ activities, now, team, selfId }: Props) {
  return (
    <section aria-labelledby="today-activities" className="flex flex-col gap-2">
      <h2 id="today-activities" className="text-lg font-semibold">
        กิจกรรมวันนี้
      </h2>
      {activities.length === 0 ? (
        <p className="text-sm text-muted-foreground">ไม่มีกิจกรรมในวันนี้</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border bg-card">
          {orderByWindow(activities, now).map((a) => {
            const done = team
              ? team.playerIds.filter((id) => team.checkIns.some((c) => c.activityId === a.id && c.userId === id)).length
              : 0;
            const self =
              selfId !== undefined && team?.checkIns.some((c) => c.activityId === a.id && c.userId === selfId);
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                <span className="font-medium">{a.name}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {a.startTime.slice(0, 5)}–{a.endTime.slice(0, 5)}
                </span>
                <ActivityStatePill state={a.state} start={a.startTime} />
                <span className="ml-auto flex items-center gap-2 text-sm">
                  {self && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      <CheckIcon aria-hidden className="size-3" />
                      คุณเช็กอินแล้ว
                    </span>
                  )}
                  {team && (
                    <span className="text-muted-foreground tabular-nums">
                      เช็กอินแล้ว {done}/{team.playerIds.length}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <Link href="/check-in" className="text-sm underline">
        ไปหน้าเช็กอิน
      </Link>
    </section>
  );
}
