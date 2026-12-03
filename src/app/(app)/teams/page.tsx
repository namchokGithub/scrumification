import Link from "next/link";
import { TeamBadge } from "@/components/team-badge";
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
            className="flex flex-col gap-3 rounded-xl border border-t-4 bg-card p-3 transition hover:-translate-y-0.5 hover:shadow-lg"
            style={{ borderTopColor: t.color }}
          >
            <TeamBadge team={t} size={96} className="mx-auto" />
            <span className="text-center font-medium">{t.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
