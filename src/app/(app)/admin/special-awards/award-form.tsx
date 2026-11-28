"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { selectClass } from "../achievements/achievement-form";
import { awardSpecialAction } from "./actions";

type Option = { id: number; label: string };

export function AwardForm({ teams, rewards }: { teams: Option[]; rewards: Option[] }) {
  const [state, formAction, pending] = useActionState(awardSpecialAction, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success("มอบรางวัลแล้ว");
    else toast.error(state.error);
  }, [state]);
  const kept = state && !state.ok ? state.values : undefined;

  return (
    <form
      key={kept ? JSON.stringify(kept) : "initial"}
      action={formAction}
      className="flex flex-wrap items-end gap-4"
    >
      <div className="flex min-w-48 flex-col gap-2">
        <Label htmlFor="aw-team">ทีม</Label>
        <select id="aw-team" name="teamId" className={selectClass} defaultValue={kept?.teamId ?? ""} required>
          <option value="">– เลือกทีม –</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-64 flex-col gap-2">
        <Label htmlFor="aw-reward">รางวัล</Label>
        <select
          id="aw-reward"
          name="achievementId"
          className={selectClass}
          defaultValue={kept?.achievementId ?? ""}
          required
        >
          <option value="">– เลือกรางวัล –</option>
          {rewards.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={pending}>
        มอบรางวัล
      </Button>
    </form>
  );
}
