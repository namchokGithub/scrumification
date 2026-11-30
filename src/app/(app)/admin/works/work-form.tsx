"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";

type FormAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

export function WorkForm({ action, name, onDone }: { action: FormAction; name?: string; onDone: () => void }) {
  const [state, formAction, pending] = useActionState(action, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(name ? "บันทึกงานแล้ว" : "เพิ่มงานแล้ว");
      onDone();
    } else {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const kept = state && !state.ok ? state.values : undefined;
  return (
    <form key={kept ? JSON.stringify(kept) : "initial"} action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="wf-name">ชื่องาน</Label>
        <Input id="wf-name" name="name" defaultValue={kept?.name ?? name} required />
        {errors?.name && <p className="text-sm text-destructive">{errors.name[0]}</p>}
      </div>
      <Button type="submit" disabled={pending}>
        บันทึก
      </Button>
    </form>
  );
}
