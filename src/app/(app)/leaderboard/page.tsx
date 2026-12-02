import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listIndividualGrants } from "@/features/individual-awards/service";
import { listTeamRanking } from "@/features/leaderboard/queries";
import { getLeaderboardVisible } from "@/features/settings/service";
import { canViewLeaderboard, isAdmin } from "@/lib/permissions";
import { Points } from "@/components/points";
import { TeamBadge } from "@/components/team-badge";
import { requireUser } from "@/lib/session";
import { VisibilityToggle } from "./visibility-toggle";

// Gold, silver and bronze for the top three; ties share a medal.
const MEDALS: Record<number, string> = {
  1: "bg-reward text-background shadow-[0_0_12px] shadow-reward/40",
  2: "bg-slate-300 text-slate-900",
  3: "bg-amber-700 text-amber-50",
};
const rankClass = (rank: number) =>
  `inline-flex size-8 items-center justify-center rounded-full text-sm font-semibold ${MEDALS[rank] ?? "text-muted-foreground"}`;

export default async function LeaderboardPage() {
  const user = await requireUser();
  const visible = await getLeaderboardVisible();
  const admin = isAdmin(user);
  if (!canViewLeaderboard(user, visible)) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Leaderboard</h1>
        <p className="text-muted-foreground">Leaderboard ยังไม่เปิดให้ดู</p>
      </div>
    );
  }
  const [ranking, grants] = await Promise.all([listTeamRanking(), listIndividualGrants()]);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Leaderboard</h1>
      {admin && <VisibilityToggle visible={visible} />}
      <section aria-label="อันดับทีม" className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">อันดับทีม</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>อันดับ</TableHead>
              <TableHead>ทีม</TableHead>
              <TableHead>แต้มสะสม</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ranking.map((t) => (
              <TableRow key={t.teamId}>
                <TableCell>
                  <span className={rankClass(t.rank)}>{t.rank}</span>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3 font-medium">
                    <TeamBadge team={t} size={36} />
                    {t.name}
                  </div>
                </TableCell>
                <TableCell className="font-semibold">
                  <Points value={t.earned} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
      <section aria-label="รางวัลรายบุคคล" className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">รางวัลรายบุคคล</h2>
        {grants.length === 0 ? (
          <p className="text-sm text-muted-foreground">ยังไม่มีรางวัลรายบุคคล</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>รางวัล</TableHead>
                <TableHead>ผู้ได้รับ</TableHead>
                <TableHead>ทีม</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {grants.map((g) => (
                <TableRow key={g.id}>
                  <TableCell>{g.awardName}</TableCell>
                  <TableCell>{g.userName}</TableCell>
                  <TableCell>{g.teamName ?? "–"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
