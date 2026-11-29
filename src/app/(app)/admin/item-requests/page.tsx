import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listItemRequests } from "@/features/shop/queries";
import { requireAdmin } from "@/lib/session";
import { formatDate } from "@/lib/shop-labels";
import { bangkokDate, bangkokTime } from "@/lib/time";
import { DecisionButtons } from "./decision-buttons";

const formatDateTime = (d: Date) => `${formatDate(bangkokDate(d))} ${bangkokTime(d).slice(0, 5)}`;

export default async function AdminItemRequestsPage() {
  const admin = await requireAdmin();
  const { pending, history } = await listItemRequests(admin);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">คำขอใช้ไอเทม</h1>
      <section aria-label="รออนุมัติ" className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">รออนุมัติ</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">ไม่มีคำขอที่รออนุมัติ</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>วันที่ขอ</TableHead>
                <TableHead>ทีม</TableHead>
                <TableHead>ไอเทม</TableHead>
                <TableHead>ผู้ขอ</TableHead>
                <TableHead>จัดการ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pending.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{formatDateTime(r.requestedAt)}</TableCell>
                  <TableCell>{r.teamName}</TableCell>
                  <TableCell>{r.itemName}</TableCell>
                  <TableCell>{r.requestedByName}</TableCell>
                  <TableCell>
                    <DecisionButtons id={r.id} label={`${r.itemName} ของ ${r.teamName}`} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
      <section aria-label="ประวัติ" className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">ประวัติ</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>วันที่ตัดสิน</TableHead>
              <TableHead>ทีม</TableHead>
              <TableHead>ไอเทม</TableHead>
              <TableHead>ผล</TableHead>
              <TableHead>ผู้ตัดสิน</TableHead>
              <TableHead>เหตุผล</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{r.decidedAt ? formatDateTime(r.decidedAt) : "–"}</TableCell>
                <TableCell>{r.teamName}</TableCell>
                <TableCell>{r.itemName}</TableCell>
                <TableCell>
                  <Badge variant={r.status === "approved" ? "default" : "destructive"}>
                    {r.status === "approved" ? "อนุมัติ" : "ปฏิเสธ"}
                  </Badge>
                </TableCell>
                <TableCell>{r.decidedByName ?? "–"}</TableCell>
                <TableCell>{r.rejectReason ?? "–"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
