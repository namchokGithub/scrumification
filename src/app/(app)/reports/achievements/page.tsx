import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { achievementReport } from "@/features/reports/queries";
import { listTeams } from "@/features/teams/queries";
import { canViewReports } from "@/lib/permissions";
import { formatPoints } from "@/lib/points";
import { requireUser } from "@/lib/session";
import { parseTeamId } from "@/lib/team-picker";
import { selectClass } from "../../admin/achievements/achievement-form";

export default async function AchievementReportPage({ searchParams }: PageProps<"/reports/achievements">) {
  const user = await requireUser();
  if (!canViewReports(user)) notFound();
  const params = await searchParams;
  const team = (Array.isArray(params.team) ? params.team[0] : params.team) ?? "";
  const teams = await listTeams();
  const rows = await achievementReport(user, parseTeamId(team));
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">รายงาน Achievement</h1>
      <form method="get" className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-40 flex-col gap-2">
          <Label htmlFor="ra-team">ทีม</Label>
          <select id="ra-team" name="team" className={selectClass} defaultValue={team}>
            <option value="">ทุกทีม</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit">ดูรายงาน</Button>
      </form>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ทีม</TableHead>
            <TableHead>Achievement</TableHead>
            <TableHead>ประเภท</TableHead>
            <TableHead>จำนวน</TableHead>
            <TableHead>แต้มที่ได้</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={`${r.teamId}-${r.achievementId}`}>
              <TableCell>{r.teamName}</TableCell>
              <TableCell>{r.achievementName}</TableCell>
              <TableCell>{r.kind === "activity" ? "กิจกรรม" : "รางวัลพิเศษ"}</TableCell>
              <TableCell>{r.count}</TableCell>
              <TableCell>{formatPoints(r.earned)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
