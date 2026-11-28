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
import { listActivities } from "@/features/activities/service";
import { requireAdmin } from "@/lib/session";
import { AchievementRowActions } from "./achievement-row-actions";
import { AddAchievementButton } from "./add-achievement-button";

export default async function AdminAchievementsPage() {
  const admin = await requireAdmin();
  const [achievements, activities] = await Promise.all([
    listAchievements(admin),
    listActivities(admin),
  ]);
  const activityOptions = activities.map((a) => ({ id: a.id, name: a.name }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">จัดการ achievement</h1>
        <AddAchievementButton activities={activityOptions} />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ชื่อ</TableHead>
            <TableHead>ประเภท</TableHead>
            <TableHead>กิจกรรม</TableHead>
            <TableHead>แต้ม</TableHead>
            <TableHead>จัดการ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {achievements.map((a) => (
            <TableRow key={a.id}>
              <TableCell>{a.name}</TableCell>
              <TableCell>
                <Badge variant={a.kind === "activity" ? "secondary" : "default"}>
                  {a.kind === "activity" ? "กิจกรรม" : "รางวัลพิเศษ"}
                </Badge>
              </TableCell>
              <TableCell>{a.activityName ?? "–"}</TableCell>
              <TableCell>{a.points}</TableCell>
              <TableCell>
                <AchievementRowActions achievement={a} activities={activityOptions} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
