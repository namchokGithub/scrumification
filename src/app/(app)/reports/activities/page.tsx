import { notFound } from "next/navigation";
import { ZodError } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ACTIVITY_REPORT_LIMIT, activityReport, type ActivityReportRow } from "@/features/reports/queries";
import { listTeams } from "@/features/teams/queries";
import { canViewReports } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { parseTeamId } from "@/lib/team-picker";
import { formatDate } from "@/lib/shop-labels";
import { bangkokDate, bangkokTime } from "@/lib/time";
import { selectClass } from "../../admin/achievements/achievement-form";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ActivityReportPage({ searchParams }: PageProps<"/reports/activities">) {
  const user = await requireUser();
  if (!canViewReports(user)) notFound();
  const params = await searchParams;
  const today = bangkokDate(new Date());
  const from = first(params.from) || today;
  const to = first(params.to) || today;
  const team = first(params.team) ?? "";
  const teams = await listTeams();

  let rows: ActivityReportRow[] = [];
  let truncated = false;
  let error: string | null = null;
  try {
    ({ rows, truncated } = await activityReport(user, { from, to, teamId: parseTeamId(team) }));
  } catch (e) {
    if (!(e instanceof ZodError)) throw e;
    error = e.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง";
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">รายงานการเช็กอิน</h1>
      <form method="get" className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="r-from">ตั้งแต่</Label>
          <Input id="r-from" name="from" type="date" defaultValue={from} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="r-to">ถึง</Label>
          <Input id="r-to" name="to" type="date" defaultValue={to} />
        </div>
        <div className="flex min-w-40 flex-col gap-2">
          <Label htmlFor="r-team">ทีม</Label>
          <select id="r-team" name="team" className={selectClass} defaultValue={team}>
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
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">ไม่มีข้อมูลในช่วงนี้</p>
      ) : (
        <>
        {truncated && (
          <p role="status" className="text-sm text-destructive">
            แสดง {ACTIVITY_REPORT_LIMIT} แถวแรก กรุณาเลือกช่วงวันที่หรือทีมให้แคบลง
          </p>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>วันที่</TableHead>
              <TableHead>กิจกรรม</TableHead>
              <TableHead>ผู้เล่น</TableHead>
              <TableHead>ทีม (ตอนเช็กอิน)</TableHead>
              <TableHead>ผู้เช็กอินให้</TableHead>
              <TableHead>เวลา</TableHead>
              <TableHead>สถานะ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.checkInId}>
                <TableCell>{formatDate(r.checkinDate)}</TableCell>
                <TableCell>{r.activityName}</TableCell>
                <TableCell>{r.playerName}</TableCell>
                <TableCell>{r.teamName ?? "–"}</TableCell>
                <TableCell>{r.checkedInByName}</TableCell>
                <TableCell>
                  {/* Back-dated check-ins: show the day the button was actually pressed. */}
                  {bangkokDate(r.checkedInAt) === r.checkinDate
                    ? bangkokTime(r.checkedInAt).slice(0, 5)
                    : `${formatDate(bangkokDate(r.checkedInAt))} ${bangkokTime(r.checkedInAt).slice(0, 5)}`}
                </TableCell>
                <TableCell>{r.cancelled ? <Badge variant="secondary">ยกเลิกแล้ว</Badge> : "ปกติ"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </>
      )}
    </div>
  );
}
