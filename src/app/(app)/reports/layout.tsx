import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { canViewReports } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

export default async function ReportsLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  if (!canViewReports(user)) notFound();
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="รายงาน" className="flex gap-4 text-sm">
        <Link href="/reports/activities" className="underline">
          การเช็กอิน
        </Link>
        <Link href="/reports/achievements" className="underline">
          Achievement
        </Link>
      </nav>
      {children}
    </div>
  );
}
