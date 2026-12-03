import type { CurrentUser } from "@/features/auth/service";
import { canViewReports, isAdmin } from "@/lib/permissions";

export type MenuItem = { href: string; label: string };
export type MenuGroup = { label: string; items: MenuItem[] };

/** Top-level pages, kept short enough for one header row. */
export function mainMenu(user: CurrentUser): MenuItem[] {
  const items: MenuItem[] = [
    { href: "/", label: "หน้าหลัก" },
    { href: "/check-in", label: "เช็กอิน" },
    { href: "/shop", label: "ร้านค้า" },
    { href: "/leaderboard", label: "Leaderboard" },
    { href: "/kanban", label: "Kanban" },
    { href: "/teams", label: "ทีมทั้งหมด" },
  ];
  if (user.teamId !== null) items.push({ href: `/teams/${user.teamId}`, label: "ทีมของฉัน" });
  if (canViewReports(user)) items.push({ href: "/reports/activities", label: "รายงาน" });
  if (isAdmin(user)) items.push({ href: "/admin", label: "จัดการ" });
  return items;
}

/** Admin pages, shown inside /admin and in the phone menu. */
export const ADMIN_MENU: MenuGroup[] = [
  {
    label: "ผู้ใช้และทีม",
    items: [
      { href: "/admin/users", label: "ผู้ใช้" },
      { href: "/admin/teams", label: "ทีม" },
    ],
  },
  {
    label: "เกม",
    items: [
      { href: "/admin/activities", label: "กิจกรรม" },
      { href: "/admin/achievements", label: "Achievement" },
      { href: "/admin/special-awards", label: "รางวัลพิเศษ" },
      { href: "/admin/individual-awards", label: "รางวัลรายบุคคล" },
    ],
  },
  {
    label: "ร้านค้า",
    items: [
      { href: "/admin/shop", label: "ไอเทม" },
      { href: "/admin/item-requests", label: "คำขอใช้ไอเทม" },
    ],
  },
  { label: "งาน", items: [{ href: "/admin/works", label: "งาน" }] },
];

/** The item whose href is the longest prefix of `pathname` ("/" only matches itself). */
export function activeHref(pathname: string, hrefs: string[]): string | undefined {
  return hrefs
    .filter((h) => (h === "/" ? pathname === "/" : pathname === h || pathname.startsWith(`${h}/`)))
    .sort((a, b) => b.length - a.length)[0];
}
