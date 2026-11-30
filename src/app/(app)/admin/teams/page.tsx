import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listTeams } from "@/features/teams/queries";
import { TEAM_IMAGES } from "@/features/teams/service";
import { requireAdmin } from "@/lib/session";
import { EditTeamButton } from "./team-form";

export default async function AdminTeamsPage() {
  await requireAdmin();
  const teams = await listTeams();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">จัดการทีม</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>รูป</TableHead>
            <TableHead>ชื่อ</TableHead>
            <TableHead>สี</TableHead>
            <TableHead>จัดการ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {teams.map((t) => (
            <TableRow key={t.id}>
              <TableCell>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.imagePath} alt="" className="size-10 object-contain" />
              </TableCell>
              <TableCell>{t.name}</TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  <span aria-hidden className="size-4 rounded-full" style={{ backgroundColor: t.color }} />
                  {t.color}
                </span>
              </TableCell>
              <TableCell>
                <EditTeamButton team={t} images={TEAM_IMAGES} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
