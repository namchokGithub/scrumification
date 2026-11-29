import Link from "next/link";
import type { Team } from "@/features/teams/queries";

/** Team links for admins / product owners; `basePath` is the page the links point to. */
export function TeamSwitcher({ teams, current, basePath }: { teams: Team[]; current: Team; basePath: string }) {
  return (
    <nav aria-label="เลือกทีม" className="flex flex-wrap gap-2 text-sm">
      {teams.map((t) => (
        <Link
          key={t.id}
          href={`${basePath}?team=${t.id}`}
          aria-current={t.id === current.id ? "page" : undefined}
          className="rounded-md border px-3 py-1 hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
        >
          {t.name}
        </Link>
      ))}
    </nav>
  );
}
