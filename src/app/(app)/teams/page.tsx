import Image from "next/image";
import Link from "next/link";
import { listTeams } from "@/features/teams/queries";
import { requireUser } from "@/lib/session";

export default async function TeamsPage() {
  await requireUser();
  const teams = await listTeams();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">ทีมทั้งหมด</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {teams.map((t) => (
          <Link
            key={t.id}
            href={`/teams/${t.id}`}
            className="flex flex-col gap-3 rounded-lg border p-3 hover:bg-muted"
          >
            <div className="h-2 rounded-full" style={{ backgroundColor: t.color }} />
            <Image
              src={t.imagePath}
              alt=""
              width={96}
              height={96}
              className="mx-auto size-24 object-contain"
            />
            <span className="text-center font-medium">{t.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
