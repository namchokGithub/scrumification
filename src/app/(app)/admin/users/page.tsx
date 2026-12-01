import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listTeams } from "@/features/teams/queries";
import { listUsers } from "@/features/users/service";
import { ROLE_LABELS } from "@/lib/role-labels";
import { requireAdmin } from "@/lib/session";
import { AddUserButton } from "./add-user-button";
import { ImportCsvButton } from "./import-csv-button";
import { UserRowActions } from "./user-row-actions";

// Server actions run with this page's limit. CSV import hashes up to 200 passwords (bcrypt cost 10,
// ~10–20 s), which would time out under a 10 s serverless limit.
export const maxDuration = 60;

export default async function AdminUsersPage() {
  const admin = await requireAdmin();
  const [users, teams] = await Promise.all([listUsers(admin), listTeams()]);
  const teamOptions = teams.map((t) => ({ id: t.id, name: t.name }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">จัดการผู้ใช้</h1>
        <div className="flex gap-2">
          <ImportCsvButton />
          <AddUserButton teams={teamOptions} />
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ชื่อ</TableHead>
            <TableHead>ชื่อผู้ใช้</TableHead>
            <TableHead>บทบาท</TableHead>
            <TableHead>ทีม</TableHead>
            <TableHead>ตำแหน่ง</TableHead>
            <TableHead>สถานะ</TableHead>
            <TableHead>จัดการ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((u) => (
            <TableRow key={u.id}>
              <TableCell>{u.name}</TableCell>
              <TableCell>{u.username}</TableCell>
              <TableCell>{ROLE_LABELS[u.role]}</TableCell>
              <TableCell>{u.teamName ?? "-"}</TableCell>
              <TableCell>{u.position ?? "-"}</TableCell>
              <TableCell>
                <Badge variant={u.isActive ? "default" : "secondary"}>
                  {u.isActive ? "ใช้งาน" : "ปิดใช้งาน"}
                </Badge>
              </TableCell>
              <TableCell>
                {u.isProtected ? (
                  <Badge variant="outline">บัญชีตัวอย่าง</Badge>
                ) : (
                  <UserRowActions user={u} isSelf={u.id === admin.id} teams={teamOptions} />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
