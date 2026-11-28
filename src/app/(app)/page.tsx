import { ROLE_LABELS } from "@/lib/role-labels";
import { requireUser } from "@/lib/session";

export default async function HomePage() {
  const user = await requireUser();
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">สวัสดี {user.name}</h1>
      <p>บทบาท: {ROLE_LABELS[user.role]}</p>
    </div>
  );
}
