import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listActivitiesOn } from "@/features/activities/queries";
import { getTeamRank } from "@/features/leaderboard/queries";
import { getTeamPoints, listTeamAchievements } from "@/features/points/queries";
import { getLeaderboardVisible } from "@/features/settings/service";
import { listUnseenDecisions } from "@/features/shop/service";
import { listTeams, type Team } from "@/features/teams/queries";
import { TeamSwitcher } from "@/components/team-switcher";
import { Points } from "@/components/points";
import { TeamBadge } from "@/components/team-badge";
import { canViewLeaderboard, canViewTeamPrivate, isAdmin } from "@/lib/permissions";
import { formatPoints } from "@/lib/points";
import { ROLE_LABELS } from "@/lib/role-labels";
import { requireUser } from "@/lib/session";
import { pickViewTeam } from "@/lib/team-picker";
import { Notifications } from "./_home/notifications";
import { bangkokDate } from "@/lib/time";

async function TeamPoints({ team, showRank }: { team: Team; showRank: boolean }) {
  const [points, achievements, rank] = await Promise.all([
    getTeamPoints(team.id),
    listTeamAchievements(team.id),
    showRank ? getTeamRank(team.id) : null,
  ]);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-3 text-lg font-semibold">
        <TeamBadge team={team} size={40} />
        แต้มของทีม {team.name}
      </h2>
      <dl className="grid grid-cols-2 gap-3 sm:max-w-2xl sm:grid-cols-3">
        <div className="rounded-xl border border-reward/30 bg-reward-soft p-4">
          <dt className="text-sm text-muted-foreground">ยอดคงเหลือ</dt>
          <dd aria-label="ยอดคงเหลือ" className="text-3xl font-semibold">
            <Points value={points.balance} />
          </dd>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <dt className="text-sm text-muted-foreground">แต้มสะสม</dt>
          <dd aria-label="แต้มสะสม" className="text-3xl font-semibold">
            <Points value={points.earned} />
          </dd>
        </div>
        {rank && (
          <div className="rounded-xl border bg-card p-4">
            <dt className="text-sm text-muted-foreground">อันดับ</dt>
            <dd aria-label="อันดับ" className="text-3xl font-semibold">
              <span className="text-primary">{rank.rank}</span>
              <span className="text-lg text-muted-foreground">/{rank.total}</span>
            </dd>
          </div>
        )}
      </dl>
      <h2 className="text-lg font-semibold">Achievement ของทีม</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ชื่อ</TableHead>
            <TableHead>รายละเอียด</TableHead>
            <TableHead>จำนวน</TableHead>
            <TableHead>แต้มที่ได้</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {achievements.map((a) => (
            <TableRow key={a.achievementId}>
              <TableCell>{a.name}</TableCell>
              <TableCell className="text-muted-foreground">{a.detail ?? "–"}</TableCell>
              <TableCell>{a.count}</TableCell>
              <TableCell>{formatPoints(a.earned)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const params = await searchParams;
  const teamParam = Array.isArray(params.team) ? params.team[0] : params.team;
  const [activities, teams] = await Promise.all([
    listActivitiesOn(bangkokDate(new Date())),
    listTeams(),
  ]);
  const team = pickViewTeam(user, teams, teamParam);
  if (team && !canViewTeamPrivate(user, team.id)) notFound();
  const canSwitch = isAdmin(user) || user.role === "product_owner";
  const showRank = canViewLeaderboard(user, await getLeaderboardVisible());
  // Read-only here; the browser marks them seen after showing them.
  const decisions = team ? await listUnseenDecisions(user, team.id) : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">สวัสดี {user.name}</h1>
        <p>บทบาท: {ROLE_LABELS[user.role]}</p>
      </div>
      {canSwitch && team && <TeamSwitcher teams={teams} current={team} basePath="/" />}
      {team && decisions.length > 0 && <Notifications teamId={team.id} decisions={decisions} />}
      {team ? (
        <TeamPoints team={team} showRank={showRank} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {user.role === "player" ? "คุณยังไม่มีทีม" : "ยังไม่มีทีม"}
        </p>
      )}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">กิจกรรมวันนี้</h2>
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">ไม่มีกิจกรรมในวันนี้</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {activities.map((a) => (
              <li key={a.id}>
                {a.name}{" "}
                <span className="text-sm text-muted-foreground">
                  {a.startTime.slice(0, 5)}–{a.endTime.slice(0, 5)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link href="/check-in" className="text-sm underline">
          ไปหน้าเช็กอิน
        </Link>
      </section>
    </div>
  );
}
