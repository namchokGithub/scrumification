import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listWorks } from "@/features/works/service";
import { requireAdmin } from "@/lib/session";
import { AddWorkButton } from "./add-work-button";
import { WorkRowActions } from "./work-row-actions";

export default async function AdminWorksPage() {
  const admin = await requireAdmin();
  const works = await listWorks(admin);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">จัดการงาน</h1>
        <AddWorkButton />
      </div>
      {works.length === 0 ? (
        <p className="text-sm text-muted-foreground">ยังไม่มีงาน</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ชื่องาน</TableHead>
              <TableHead>จัดการ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {works.map((w) => (
              <TableRow key={w.id}>
                <TableCell>{w.name}</TableCell>
                <TableCell>
                  <WorkRowActions work={w} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
