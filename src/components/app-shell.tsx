import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/(auth)/login/actions";
import { Button } from "@/components/ui/button";
import type { CurrentUser } from "@/features/auth/service";
import { canViewReports, isAdmin } from "@/lib/permissions";

type MenuItem = { href: string; label: string };

function menuFor(user: CurrentUser): MenuItem[] {
  const items: MenuItem[] = [{ href: "/", label: "หน้าหลัก" }];
  items.push({ href: "/check-in", label: "เช็กอิน" });
  items.push({ href: "/shop", label: "ร้านค้า" });
  items.push({ href: "/leaderboard", label: "Leaderboard" });
  items.push({ href: "/kanban", label: "Kanban" });
  items.push({ href: "/teams", label: "ทีมทั้งหมด" });
  if (user.teamId !== null) items.push({ href: `/teams/${user.teamId}`, label: "ทีมของฉัน" });
  if (canViewReports(user)) items.push({ href: "/reports/activities", label: "รายงาน" });
  if (isAdmin(user)) items.push({ href: "/admin/users", label: "จัดการผู้ใช้" });
  if (isAdmin(user)) items.push({ href: "/admin/teams", label: "จัดการทีม" });
  if (isAdmin(user)) items.push({ href: "/admin/activities", label: "จัดการกิจกรรม" });
  if (isAdmin(user)) items.push({ href: "/admin/achievements", label: "จัดการ achievement" });
  if (isAdmin(user)) items.push({ href: "/admin/special-awards", label: "รางวัลพิเศษ" });
  if (isAdmin(user)) items.push({ href: "/admin/shop", label: "จัดการร้านค้า" });
  if (isAdmin(user)) items.push({ href: "/admin/item-requests", label: "คำขอใช้ไอเทม" });
  if (isAdmin(user)) items.push({ href: "/admin/individual-awards", label: "รางวัลรายบุคคล" });
  if (isAdmin(user)) items.push({ href: "/admin/works", label: "จัดการงาน" });
  // Later slices add menu items here.
  return items;
}

export function AppShell({ user, children }: { user: CurrentUser; children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="font-semibold">Scrumification</span>
          <nav className="flex flex-1 flex-wrap gap-4 text-sm">
            {menuFor(user).map((item) => (
              <Link key={item.href} href={item.href} className="hover:underline">
                {item.label}
              </Link>
            ))}
          </nav>
          <span className="text-sm text-muted-foreground">{user.name}</span>
          <form action={logoutAction}>
            <Button type="submit" variant="outline" size="sm">
              ออกจากระบบ
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4">{children}</main>
    </div>
  );
}
