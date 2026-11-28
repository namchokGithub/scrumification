import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listAchievements } from "@/features/achievements/service";
import { listSpecialAwards } from "@/features/special-awards/service";
import { listTeams } from "@/features/teams/queries";
import { formatPoints } from "@/lib/points";
import { requireAdmin } from "@/lib/session";
import { bangkokDate, bangkokTime } from "@/lib/time";
import { AwardForm } from "./award-form";
import { RevokeButton } from "./revoke-button";

function formatDateTime(d: Date) {
  const [y, m, day] = bangkokDate(d).split("-");
  return `${day}/${m}/${y} ${bangkokTime(d).slice(0, 5)}`;
}

export default async function AdminSpecialAwardsPage() {
  const admin = await requireAdmin();
  const [awards, achievements, teams] = await Promise.all([
    listSpecialAwards(admin),
    listAchievements(admin),
    listTeams(),
  ]);
  const rewards = achievements
    .filter((a) => a.kind === "special")
    .map((a) => ({ id: a.id, label: `${a.name} (${a.points} แต้ม)` }));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">รางวัลพิเศษ</h1>
      <AwardForm teams={teams.map((t) => ({ id: t.id, label: t.name }))} rewards={rewards} />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>วันที่</TableHead>
            <TableHead>ทีม</TableHead>
            <TableHead>รางวัล</TableHead>
            <TableHead>แต้ม</TableHead>
            <TableHead>ผู้มอบ</TableHead>
            <TableHead>สถานะ</TableHead>
            <TableHead>จัดการ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {awards.map((a) => (
            <TableRow key={a.id}>
              <TableCell>{formatDateTime(a.awardedAt)}</TableCell>
              <TableCell>{a.teamName}</TableCell>
              <TableCell>{a.achievementName}</TableCell>
              <TableCell>{formatPoints(a.amount)}</TableCell>
              <TableCell>{a.awardedByName}</TableCell>
              <TableCell>
                {a.revokedAt ? <Badge variant="secondary">เพิกถอนแล้ว</Badge> : "ใช้งาน"}
              </TableCell>
              <TableCell>
                {!a.revokedAt && (
                  <RevokeButton id={a.id} label={`${a.achievementName} ของ ${a.teamName}`} />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
