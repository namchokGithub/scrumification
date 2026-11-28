import Link from "next/link";
import { listActivitiesOn } from "@/features/activities/queries";
import { ROLE_LABELS } from "@/lib/role-labels";
import { requireUser } from "@/lib/session";
import { bangkokDate } from "@/lib/time";

export default async function HomePage() {
  const user = await requireUser();
  const activities = await listActivitiesOn(bangkokDate(new Date()));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">สวัสดี {user.name}</h1>
        <p>บทบาท: {ROLE_LABELS[user.role]}</p>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">กิจกรรมวันนี้</h2>
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">ไม่มีกิจกรรมในวันนี้</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {activities.map((a) => (
              <li key={a.id}>
                {a.name}{" "}
                <span className="text-sm text-muted-foreground">
                  {a.startTime.slice(0, 5)}–{a.endTime.slice(0, 5)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link href="/check-in" className="text-sm underline">
          ไปหน้าเช็กอิน
        </Link>
      </section>
    </div>
  );
}
