import Link from "next/link";
import { TeamDot } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listActivitiesOn, listCheckIns } from "@/features/activities/queries";
import { isRealDate } from "@/features/activities/schema";
import { getTeamWithMembers, listTeams } from "@/features/teams/queries";
import { canCheckIn, isAdmin } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { parseTeamId } from "@/lib/team-picker";
import { bangkokDate, bangkokTime } from "@/lib/time";
import { CheckInButton } from "./check-in-button";

const hhmm = (t: string) => t.slice(0, 5);
const status = (e: { checkedInAt: Date; checkedInByName: string }) =>
  `เช็กอินแล้ว ${hhmm(bangkokTime(e.checkedInAt))} โดย ${e.checkedInByName}`;

export default async function CheckInPage({ searchParams }: PageProps<"/check-in">) {
  const user = await requireUser();
  const params = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  const teams = await listTeams();
  const teamParam = first(params.team);
  const requested = parseTeamId(teamParam);
  const team =
    teams.find((t) => t.id === requested) ??
    teams.find((t) => t.id === user.teamId) ??
    teams[0];

  if (!team) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-semibold">เช็กอินกิจกรรม</h1>
        <p className="text-muted-foreground">ยังไม่มีทีม</p>
      </div>
    );
  }

  const admin = isAdmin(user);
  const nowDate = new Date();
  const today = bangkokDate(nowDate);
  const nowTime = bangkokTime(nowDate);
  const dateParam = first(params.date);
  const date = admin && dateParam && isRealDate(dateParam) ? dateParam : today;

  const [activities, data, checkIns] = await Promise.all([
    listActivitiesOn(date),
    getTeamWithMembers(team.id),
    listCheckIns(team.id, date),
  ]);
  const players = data?.players ?? [];
  const allowed = canCheckIn(user, team.id);
  const dateQuery = admin ? `&date=${date}` : "";

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">เช็กอินกิจกรรม</h1>
      <nav aria-label="เลือกทีม" className="flex flex-wrap gap-2 text-sm">
        {teams.map((t) => (
          <Link
            key={t.id}
            href={`/check-in?team=${t.id}${dateQuery}`}
            aria-current={t.id === team.id ? "page" : undefined}
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 transition-colors hover:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            <TeamDot color={t.color} />
            {t.name}
          </Link>
        ))}
      </nav>
      {admin && (
        <form method="get" className="flex items-end gap-2">
          <input type="hidden" name="team" value={team.id} />
          <label className="flex flex-col gap-1 text-sm">
            วันที่
            <input
              type="date"
              name="date"
              defaultValue={date}
              className="rounded-md border px-2 py-1"
            />
          </label>
          <Button type="submit" variant="outline" size="sm">
            ดู
          </Button>
        </form>
      )}
      {activities.length === 0 ? (
        <p className="text-muted-foreground">
          {date === today
            ? "ไม่มีกิจกรรมในวันนี้"
            : `ไม่มีกิจกรรมในวันที่ ${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`}
        </p>
      ) : (
        activities.map((a) => {
          const open = admin || (nowTime >= a.startTime && nowTime <= a.endTime);
          const canPress = allowed && open;
          return (
          <section key={a.id} aria-label={a.name} className="flex flex-col gap-2">
            <div className="flex items-baseline gap-3">
              <h2 className="text-lg font-semibold">{a.name}</h2>
              <span className="text-sm text-muted-foreground">
                {hhmm(a.startTime)}–{hhmm(a.endTime)}
              </span>
            </div>
            {allowed && !open && (
              <p className="text-sm text-muted-foreground">
                เปิดเช็กอิน {hhmm(a.startTime)}–{hhmm(a.endTime)}
              </p>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ชื่อ</TableHead>
                  <TableHead>สถานะ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ...players.map((p) => ({ id: p.id, name: p.name, inactive: false })),
                  // Deactivated players still holding a check-in: shown so an admin can cancel it.
                  ...checkIns
                    .filter((c) => c.activityId === a.id && !c.userActive)
                    .map((c) => ({ id: c.userId, name: c.userName, inactive: true })),
                ].map((p) => {
                  const entry = checkIns.find((c) => c.activityId === a.id && c.userId === p.id);
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        {p.name}
                        {p.inactive && <span className="ml-2 text-xs text-muted-foreground">(ปิดใช้งาน)</span>}
                      </TableCell>
                      <TableCell>
                        {canPress && (!p.inactive || admin) ? (
                          <div className="flex items-center gap-3">
                            <CheckInButton
                              activityId={a.id}
                              userId={p.id}
                              date={admin ? date : null}
                              checkedIn={!!entry}
                            />
                            {entry && <span className="text-sm">{status(entry)}</span>}
                          </div>
                        ) : entry ? (
                          status(entry)
                        ) : (
                          "–"
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </section>
          );
        })
      )}
    </div>
  );
}
