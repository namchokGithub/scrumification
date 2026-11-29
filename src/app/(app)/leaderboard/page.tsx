import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listIndividualGrants } from "@/features/individual-awards/service";
import { listTeamRanking } from "@/features/leaderboard/queries";
import { getLeaderboardVisible } from "@/features/settings/service";
import { canViewLeaderboard, isAdmin } from "@/lib/permissions";
import { formatPoints } from "@/lib/points";
import { requireUser } from "@/lib/session";
import { VisibilityToggle } from "./visibility-toggle";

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
                <TableCell className="font-semibold">{t.rank}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={t.imagePath} alt="" className="size-8 object-contain" />
                    <span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: t.color }} />
                    {t.name}
                  </div>
                </TableCell>
                <TableCell>{formatPoints(t.earned)}</TableCell>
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
