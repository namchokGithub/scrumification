import Image from "next/image";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getTeamWithMembers, type Member } from "@/features/teams/queries";

function MemberList({ title, members }: { title: string; members: Member[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {members.length === 0 ? (
        <p className="text-sm text-muted-foreground">ยังไม่มีสมาชิก</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex size-9 items-center justify-center rounded-full bg-muted font-medium"
              >
                {Array.from(m.name)[0]}
              </span>
              <span>{m.name}</span>
              {m.position && <span className="text-sm text-muted-foreground">{m.position}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function TeamPage({ params }: PageProps<"/teams/[id]">) {
  await requireUser();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const data = await getTeamWithMembers(Number(id));
  if (!data) notFound();
  const { team, mentors, players } = data;
  return (
    <div className="flex flex-col gap-6">
      <div className="h-2 rounded-full" style={{ backgroundColor: team.color }} />
      <div className="flex items-center gap-4">
        <Image
          src={team.imagePath}
          alt=""
          width={64}
          height={64}
          className="size-16 rounded-lg object-contain"
        />
        <h1 className="text-2xl font-semibold">{team.name}</h1>
      </div>
      <MemberList title="พี่เลี้ยง" members={mentors} />
      <MemberList title="ผู้เล่น" members={players} />
    </div>
  );
}
