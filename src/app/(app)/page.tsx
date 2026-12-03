import { notFound } from "next/navigation";
import { listActivitiesOn, listCheckIns } from "@/features/activities/queries";
import { getTeamRank } from "@/features/leaderboard/queries";
import { getTeamPoints, listTeamAchievements } from "@/features/points/queries";
import { getLeaderboardVisible } from "@/features/settings/service";
import { listUnseenDecisions } from "@/features/shop/service";
import { getTeamWithMembers, listTeams, type Team } from "@/features/teams/queries";
import { TeamSwitcher } from "@/components/team-switcher";
import { Points } from "@/components/points";
import { TeamBadge } from "@/components/team-badge";
import { canViewLeaderboard, canViewTeamPrivate, isAdmin } from "@/lib/permissions";
import { ROLE_LABELS } from "@/lib/role-labels";
import { requireUser } from "@/lib/session";
import { pickViewTeam } from "@/lib/team-picker";
import { bangkokDate, bangkokTime } from "@/lib/time";
import { AchievementBadges } from "./_home/achievement-badges";
import { Notifications } from "./_home/notifications";
import { TodayActivities } from "./_home/today-activities";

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
      <AchievementBadges achievements={achievements} />
    </section>
  );
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const params = await searchParams;
  const teamParam = Array.isArray(params.team) ? params.team[0] : params.team;
  const now = new Date();
  const date = bangkokDate(now);
  const [activities, teams] = await Promise.all([listActivitiesOn(date), listTeams()]);
  const team = pickViewTeam(user, teams, teamParam);
  if (team && !canViewTeamPrivate(user, team.id)) notFound();
  const today = team
    ? await Promise.all([listCheckIns(team.id, date), getTeamWithMembers(team.id)]).then(([checkIns, data]) => ({
        checkIns,
        playerIds: (data?.players ?? []).map((p) => p.id),
      }))
    : null;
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
      <TodayActivities
        activities={activities}
        now={bangkokTime(now)}
        team={team && today ? { checkIns: today.checkIns, playerIds: today.playerIds } : undefined}
        selfId={user.role === "player" && team?.id === user.teamId ? user.id : undefined}
      />
    </div>
  );
}
