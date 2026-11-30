import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  listActivePlayers,
  listIndividualAwards,
  listIndividualGrants,
} from "@/features/individual-awards/service";
import { requireAdmin } from "@/lib/session";
import { formatDate } from "@/lib/shop-labels";
import { bangkokDate } from "@/lib/time";
import { revokeIndividualGrantAction } from "./actions";
import { AddAwardButton } from "./add-award-button";
import { AwardRowActions } from "./award-row-actions";
import { ConfirmButton } from "@/components/confirm-button";
import { GrantForm } from "./grant-form";

export default async function AdminIndividualAwardsPage() {
  const admin = await requireAdmin();
  const [awards, players, grants] = await Promise.all([
    listIndividualAwards(admin),
    listActivePlayers(admin),
    listIndividualGrants(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">รางวัลรายบุคคล</h1>
        <AddAwardButton />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ชื่อ</TableHead>
            <TableHead>รายละเอียด</TableHead>
            <TableHead>จำนวนผู้ได้รับ</TableHead>
            <TableHead>จัดการ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {awards.map((a) => (
            <TableRow key={a.id}>
              <TableCell>{a.name}</TableCell>
              <TableCell className="text-muted-foreground">{a.detail ?? "–"}</TableCell>
              <TableCell>{a.grantCount}</TableCell>
              <TableCell>
                <AwardRowActions award={a} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <section aria-label="มอบรางวัล" className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">มอบรางวัล</h2>
        <GrantForm
          awards={awards.map((a) => ({ id: a.id, label: a.name }))}
          players={players.map((p) => ({ id: p.id, label: `${p.name} (${p.teamName ?? "ไม่มีทีม"})` }))}
        />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>รางวัล</TableHead>
              <TableHead>ผู้ได้รับ</TableHead>
              <TableHead>ทีม</TableHead>
              <TableHead>วันที่</TableHead>
              <TableHead>จัดการ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grants.map((g) => (
              <TableRow key={g.id}>
                <TableCell>{g.awardName}</TableCell>
                <TableCell>{g.userName}</TableCell>
                <TableCell>{g.teamName ?? "–"}</TableCell>
                <TableCell>{formatDate(bangkokDate(g.awardedAt))}</TableCell>
                <TableCell>
                  <ConfirmButton
                    label="ถอน"
                    title="ถอนการมอบรางวัล"
                    description={`ถอน ${g.awardName} จาก ${g.userName} ใช่หรือไม่`}
                    confirmLabel="ยืนยันการถอน"
                    success="ถอนการมอบรางวัลแล้ว"
                    run={revokeIndividualGrantAction.bind(null, g.id)}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
