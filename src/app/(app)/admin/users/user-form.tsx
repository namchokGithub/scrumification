"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Role } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { ROLE_LABELS } from "@/lib/role-labels";

export type FormUser = {
  name: string;
  username: string;
  role: Role;
  teamId: number | null;
  position: string | null;
};

type FormAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

const NO_TEAM = "none";
const roleItems = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));

function FieldError({ errors }: { errors?: string[] }) {
  return errors?.length ? <p className="text-sm text-destructive">{errors[0]}</p> : null;
}

export function UserForm({
  action,
  teams,
  user,
  lockRole = false,
  onDone,
}: {
  action: FormAction;
  teams: { id: number; name: string }[];
  user?: FormUser;
  lockRole?: boolean;
  onDone: () => void;
}) {
  const [role, setRole] = useState<Role>(user?.role ?? "player");
  const [teamId, setTeamId] = useState<string>(user?.teamId != null ? String(user.teamId) : NO_TEAM);
  const [state, formAction, pending] = useActionState(action, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(user ? "บันทึกผู้ใช้แล้ว" : "เพิ่มผู้ใช้แล้ว");
      onDone();
    } else {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  // React 19 resets uncontrolled inputs after an action; re-seed them with what was submitted (never the password).
  const kept = state && !state.ok ? state.values : undefined;
  const formKey = kept ? JSON.stringify(kept) : "initial";
  const teamEnabled = role === "player" || role === "mentor";
  const teamItems = [
    { value: NO_TEAM, label: "ไม่มีทีม" },
    ...teams.map((t) => ({ value: String(t.id), label: t.name })),
  ];

  return (
    <form key={formKey} action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="uf-name">ชื่อ</Label>
        <Input id="uf-name" name="name" defaultValue={kept?.name ?? user?.name} required />
        <FieldError errors={fieldErrors?.name} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="uf-username">ชื่อผู้ใช้</Label>
        <Input id="uf-username" name="username" defaultValue={kept?.username ?? user?.username} required />
        <FieldError errors={fieldErrors?.username} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="uf-password">รหัสผ่าน</Label>
        <Input
          id="uf-password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder={user ? "เว้นว่างถ้าไม่เปลี่ยน" : undefined}
          required={!user}
        />
        <FieldError errors={fieldErrors?.password} />
      </div>
      <div className="flex flex-col gap-2">
        <Label id="uf-role-label">บทบาท</Label>
        <input type="hidden" name="role" value={role} />
        {lockRole ? (
          <p className="text-sm">{ROLE_LABELS[role]}</p>
        ) : (
          <Select
            items={roleItems}
            value={role}
            onValueChange={(v) => {
              const next = v as Role;
              setRole(next);
              if (next !== "player" && next !== "mentor") setTeamId(NO_TEAM);
            }}
          >
            <SelectTrigger aria-labelledby="uf-role-label" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roleItems.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <FieldError errors={fieldErrors?.role} />
      </div>
      <div className="flex flex-col gap-2">
        <Label id="uf-team-label">ทีม</Label>
        <input type="hidden" name="teamId" value={teamEnabled && teamId !== NO_TEAM ? teamId : ""} />
        <Select
          items={teamItems}
          value={teamEnabled ? teamId : NO_TEAM}
          onValueChange={(v) => setTeamId(v ?? NO_TEAM)}
          disabled={!teamEnabled}
        >
          <SelectTrigger aria-labelledby="uf-team-label" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {teamItems.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError errors={fieldErrors?.teamId} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="uf-position">ตำแหน่ง</Label>
        <Input id="uf-position" name="position" defaultValue={kept?.position ?? user?.position ?? ""} />
        <FieldError errors={fieldErrors?.position} />
      </div>
      <Button type="submit" disabled={pending}>
        บันทึก
      </Button>
    </form>
  );
}
