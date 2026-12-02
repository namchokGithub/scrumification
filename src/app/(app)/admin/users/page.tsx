import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listTeams } from "@/features/teams/queries";
import { listUsers, parseUserFilter } from "@/features/users/service";
import { ROLE_LABELS } from "@/lib/role-labels";
import { selectClass } from "../achievements/achievement-form";
import { requireAdmin } from "@/lib/session";
import { AddUserButton } from "./add-user-button";
import { ImportCsvButton } from "./import-csv-button";
import { UserRowActions } from "./user-row-actions";

// Server actions run with this page's limit. CSV import hashes up to 200 passwords (bcrypt cost 10,
// ~10–20 s), which would time out under a 10 s serverless limit.
export const maxDuration = 60;

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const filter = parseUserFilter({
    q: first(params.q),
    team: first(params.team) || undefined,
    role: first(params.role) || undefined,
    status: first(params.status) || undefined,
  });
  const filtered = Object.values(filter).some((v) => v !== undefined);
  const [users, total, teams] = await Promise.all([
    listUsers(admin, filter),
    filtered ? listUsers(admin).then((all) => all.length) : null,
    listTeams(),
  ]);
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
      <form method="get" role="search" className="flex flex-wrap items-end gap-2 rounded-xl border bg-card p-3">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
          <span className="text-muted-foreground">ค้นหา</span>
          <Input type="search" name="q" defaultValue={filter.q ?? ""} placeholder="ชื่อหรือชื่อผู้ใช้" aria-label="ค้นหาผู้ใช้" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">ทีม</span>
          <select name="team" defaultValue={filter.team === undefined ? "" : String(filter.team)} className={selectClass}>
            <option value="">ทั้งหมด</option>
            {teamOptions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
            <option value="none">ไม่มีทีม</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">บทบาท</span>
          <select name="role" defaultValue={filter.role ?? ""} className={selectClass}>
            <option value="">ทั้งหมด</option>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">สถานะ</span>
          <select name="status" defaultValue={filter.status ?? ""} className={selectClass}>
            <option value="">ทั้งหมด</option>
            <option value="active">ใช้งาน</option>
            <option value="inactive">ปิดใช้งาน</option>
          </select>
        </label>
        <Button type="submit">ค้นหา</Button>
        {filtered && (
          <Link href="/admin/users" className="px-2 py-1.5 text-sm text-muted-foreground underline-offset-4 hover:underline">
            ล้างตัวกรอง
          </Link>
        )}
      </form>
      {filtered && (
        <p className="text-sm text-muted-foreground">
          แสดง {users.length} จาก {total} คน
        </p>
      )}
      {users.length === 0 ? (
        <p className="text-sm text-muted-foreground">ไม่พบผู้ใช้ที่ตรงกับตัวกรอง</p>
      ) : (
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
      )}
    </div>
  );
}
