import { PackageIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TeamSwitcher } from "@/components/team-switcher";
import { getTeamPoints } from "@/features/points/queries";
import { listInventory, listShopForTeam, type ShopItemView } from "@/features/shop/queries";
import { listTeams } from "@/features/teams/queries";
import { canActOnTeam, canViewTeamPrivate, isAdmin } from "@/lib/permissions";
import { Points } from "@/components/points";
import { requireUser } from "@/lib/session";
import { saleStatusText } from "@/features/shop/sale-status";
import { ITEM_TYPE_LABELS, formatDate } from "@/lib/shop-labels";
import { pickViewTeam } from "@/lib/team-picker";
import { bangkokDate } from "@/lib/time";
import { ShopBusyProvider } from "./shop-busy";
import { BuyForm } from "./buy-form";
import { UseButton } from "./use-button";

const hhmm = (t: string | null) => (t ?? "").slice(0, 5);

function conditions(item: ShopItemView) {
  if (item.type === "daily") {
    const left = Math.max(item.dailyLimit! - item.soldToday, 0);
    const dates =
      item.saleStartDate || item.saleEndDate
        ? ` · ${item.saleStartDate ? formatDate(item.saleStartDate) : "…"} – ${item.saleEndDate ? formatDate(item.saleEndDate) : "…"}`
        : "";
    return `วันนี้เหลือ ${left}/${item.dailyLimit} · ขาย ${hhmm(item.saleStartTime)}–${hhmm(item.saleEndTime)}${dates}`;
  }
  if (item.type === "special") return `เหลือ ${item.stock} ชิ้น`;
  return null;
}

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const user = await requireUser();
  const params = await searchParams;
  const teamParam = Array.isArray(params.team) ? params.team[0] : params.team;
  const teams = await listTeams();
  const team = pickViewTeam(user, teams, teamParam);
  if (!team) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">ร้านค้า</h1>
        <p className="text-sm text-muted-foreground">{user.role === "player" ? "คุณยังไม่มีทีม" : "ยังไม่มีทีม"}</p>
      </div>
    );
  }
  if (!canViewTeamPrivate(user, team.id)) notFound();
  const canAct = canActOnTeam(user, team.id);
  const now = new Date();
  const today = bangkokDate(now);
  const [points, items, inventory] = await Promise.all([
    getTeamPoints(team.id),
    listShopForTeam(team.id, now),
    listInventory(team.id),
  ]);
  const ownedById = new Map(inventory.map((r) => [r.shopItemId, r.owned]));
  const ownedTotal = inventory.reduce((n, r) => n + r.owned, 0);
  const pendingTotal = inventory.reduce((n, r) => n + r.pending, 0);

  return (
    <ShopBusyProvider>
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">ร้านค้า</h1>
        <p className="flex flex-wrap items-center gap-2">
          ยอดคงเหลือของทีม {team.name}:
          <span aria-label="ยอดคงเหลือ" className="rounded-full border border-reward/30 bg-reward-soft px-3 py-0.5 text-lg font-semibold">
            <Points value={points.balance} />
          </span>
          <a
            href="#inventory"
            className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-sm transition hover:border-primary/40"
          >
            <PackageIcon aria-hidden className="size-4 text-primary" />
            คลังของทีม
            <span className="text-muted-foreground">
              · มี {ownedTotal} ชิ้น{pendingTotal > 0 && ` · รออนุมัติ ${pendingTotal}`}
            </span>
          </a>
        </p>
      </div>
      {(isAdmin(user) || user.role === "product_owner") && (
        <TeamSwitcher teams={teams} current={team} basePath="/shop" />
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <article key={item.id} aria-label={item.name} className="flex flex-col gap-2 rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.imagePath} alt="" className="h-24 w-full object-contain" />
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{item.name}</h2>
              <Badge variant="secondary">{ITEM_TYPE_LABELS[item.type]}</Badge>
            </div>
            {item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}
            {(ownedById.get(item.id) ?? 0) > 0 && (
              <p className="inline-flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                <PackageIcon aria-hidden className="size-3" />
                มีในคลัง {ownedById.get(item.id)}
              </p>
            )}
            <p className="font-semibold">
              <Points value={String(item.price)} /> <span className="text-sm font-normal text-muted-foreground">แต้ม</span>
            </p>
            {conditions(item) && <p className="text-sm text-muted-foreground">{conditions(item)}</p>}
            {canAct && <BuyForm teamId={team.id} item={item} disabled={!item.onSale} />}
            {saleStatusText(item.status, item, today) && (
              <p className="text-sm text-reward">{saleStatusText(item.status, item, today)}</p>
            )}
          </article>
        ))}
      </div>
      <section id="inventory" aria-label="คลังของทีม" className="flex scroll-mt-20 flex-col gap-2">
        <h2 className="text-lg font-semibold">คลังของทีม</h2>
        {inventory.length === 0 ? (
          <p className="text-sm text-muted-foreground">ยังไม่มีไอเทมในคลัง</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ไอเทม</TableHead>
                <TableHead>มีอยู่</TableHead>
                <TableHead>รออนุมัติ</TableHead>
                <TableHead>จัดการ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {inventory.map((row) => (
                <TableRow key={row.shopItemId}>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={row.imagePath} alt="" className="size-8 object-contain" />
                      {row.name}
                    </span>
                  </TableCell>
                  <TableCell>{row.owned}</TableCell>
                  <TableCell>{row.pending}</TableCell>
                  <TableCell>
                    {canAct && row.owned > 0 && <UseButton teamId={team.id} shopItemId={row.shopItemId} />}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
    </ShopBusyProvider>
  );
}
