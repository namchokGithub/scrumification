"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { selectClass } from "../achievements/achievement-form";
import { grantIndividualAwardAction } from "./actions";

type Option = { id: number; label: string };

export function GrantForm({ awards, players }: { awards: Option[]; players: Option[] }) {
  const [state, formAction, pending] = useActionState(grantIndividualAwardAction, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success("มอบรางวัลแล้ว");
    else toast.error(state.error);
  }, [state]);
  const kept = state && !state.ok ? state.values : undefined;
  return (
    <form key={kept ? JSON.stringify(kept) : "initial"} action={formAction} className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-48 flex-col gap-2">
        <Label htmlFor="g-award">รางวัล</Label>
        <select id="g-award" name="individualAwardId" className={selectClass} defaultValue={kept?.individualAwardId ?? ""} required>
          <option value="">– เลือกรางวัล –</option>
          {awards.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-64 flex-col gap-2">
        <Label htmlFor="g-player">ผู้เล่น</Label>
        <select id="g-player" name="userId" className={selectClass} defaultValue={kept?.userId ?? ""} required>
          <option value="">– เลือกผู้เล่น –</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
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
