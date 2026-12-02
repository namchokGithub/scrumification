import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listShopItems, type ShopItemRow } from "@/features/shop/items-service";
import { requireAdmin } from "@/lib/session";
import { ITEM_TYPE_LABELS, formatDate } from "@/lib/shop-labels";
import { AddItemButton } from "./add-item-button";
import { ItemRowActions } from "./item-row-actions";

function conditions(item: ShopItemRow) {
  if (item.type === "special") return `สต็อก ${item.stock}`;
  if (item.type === "daily") {
    const window = `วันละ ${item.dailyLimit} ชิ้น · ${item.saleStartTime!.slice(0, 5)}–${item.saleEndTime!.slice(0, 5)}`;
    const dates =
      item.saleStartDate || item.saleEndDate
        ? ` · ${item.saleStartDate ? formatDate(item.saleStartDate) : "…"} – ${item.saleEndDate ? formatDate(item.saleEndDate) : "…"}`
        : "";
    return window + dates;
  }
  return "–";
}

export default async function AdminShopPage() {
  const admin = await requireAdmin();
  const items = await listShopItems(admin);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">จัดการร้านค้า</h1>
        <AddItemButton />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ชื่อ</TableHead>
            <TableHead>ประเภท</TableHead>
            <TableHead>ราคา</TableHead>
            <TableHead>เงื่อนไข</TableHead>
            <TableHead>สถานะ</TableHead>
            <TableHead>จัดการ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell>
                <span className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.imagePath} alt="" className="size-8 object-contain" />
                  {item.name}
                </span>
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{ITEM_TYPE_LABELS[item.type]}</Badge>
              </TableCell>
              <TableCell>{item.price}</TableCell>
              <TableCell>{conditions(item)}</TableCell>
              <TableCell>{item.isActive ? "เปิดขาย" : "ปิดขาย"}</TableCell>
              <TableCell>
                <ItemRowActions item={item} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
