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
import { getTeamPoints, listTeamAchievements } from "@/features/points/queries";
import { listTeams, type Team } from "@/features/teams/queries";
import { canViewTeamPrivate, isAdmin, type Actor } from "@/lib/permissions";
import { formatPoints } from "@/lib/points";
import { ROLE_LABELS } from "@/lib/role-labels";
import { requireUser } from "@/lib/session";
import { bangkokDate } from "@/lib/time";

/** Players and mentors always see their own team; admins and product owners pick one via ?team=. */
function pickTeam(user: Actor, teams: Team[], teamParam: string | undefined): Team | null {
  if (user.role === "player" || user.role === "mentor") {
    return teams.find((t) => t.id === user.teamId) ?? null;
  }
  const requested = teamParam && /^\d+$/.test(teamParam) ? Number(teamParam) : null;
  return teams.find((t) => t.id === requested) ?? teams[0] ?? null;
}

async function TeamPoints({ team }: { team: Team }) {
  const [points, achievements] = await Promise.all([
    getTeamPoints(team.id),
    listTeamAchievements(team.id),
  ]);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">แต้มของทีม {team.name}</h2>
      <dl className="grid grid-cols-2 gap-4 sm:max-w-md">
        <div className="rounded-md border p-3">
          <dt className="text-sm text-muted-foreground">ยอดคงเหลือ</dt>
          <dd aria-label="ยอดคงเหลือ" className="text-2xl font-semibold">
            {formatPoints(points.balance)}
          </dd>
        </div>
        <div className="rounded-md border p-3">
          <dt className="text-sm text-muted-foreground">แต้มสะสม</dt>
          <dd aria-label="แต้มสะสม" className="text-2xl font-semibold">
            {formatPoints(points.earned)}
          </dd>
        </div>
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
  const team = pickTeam(user, teams, teamParam);
  if (team && !canViewTeamPrivate(user, team.id)) notFound();
  const canSwitch = isAdmin(user) || user.role === "product_owner";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">สวัสดี {user.name}</h1>
        <p>บทบาท: {ROLE_LABELS[user.role]}</p>
      </div>
      {canSwitch && team && (
        <nav aria-label="เลือกทีม" className="flex flex-wrap gap-2 text-sm">
          {teams.map((t) => (
            <Link
              key={t.id}
              href={`/?team=${t.id}`}
              aria-current={t.id === team.id ? "page" : undefined}
              className="rounded-md border px-3 py-1 hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
            >
              {t.name}
            </Link>
          ))}
        </nav>
      )}
      {team ? (
        <TeamPoints team={team} />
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
