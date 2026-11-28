import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listActivities } from "@/features/activities/service";
import { requireAdmin } from "@/lib/session";
import { AddActivityButton } from "./add-activity-button";
import { ActivityRowActions } from "./activity-row-actions";

// "YYYY-MM-DD" -> "DD/MM/YYYY" without Date, to avoid timezone shifts.
function formatDate(value: string) {
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${y}`;
}

export default async function AdminActivitiesPage() {
  const admin = await requireAdmin();
  const activities = await listActivities(admin);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">จัดการกิจกรรม</h1>
        <AddActivityButton />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ชื่อกิจกรรม</TableHead>
            <TableHead>ช่วงวันที่</TableHead>
            <TableHead>เวลา</TableHead>
            <TableHead>สถานะ</TableHead>
            <TableHead>จัดการ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {activities.map((a) => (
            <TableRow key={a.id}>
              <TableCell>{a.name}</TableCell>
              <TableCell>
                {formatDate(a.startDate)} – {formatDate(a.endDate)}
              </TableCell>
              <TableCell>
                {a.startTime.slice(0, 5)}–{a.endTime.slice(0, 5)}
              </TableCell>
              <TableCell>
                <Badge variant={a.isActive ? "default" : "secondary"}>
                  {a.isActive ? "เปิด" : "ปิด"}
                </Badge>
              </TableCell>
              <TableCell>
                <ActivityRowActions activity={a} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
