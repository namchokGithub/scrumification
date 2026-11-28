"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";

export type FormActivity = {
  name: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
};

type FormAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

function FieldError({ errors }: { errors?: string[] }) {
  return errors?.length ? <p className="text-sm text-destructive">{errors[0]}</p> : null;
}

export function ActivityForm({
  action,
  activity,
  onDone,
}: {
  action: FormAction;
  activity?: FormActivity;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(activity ? "บันทึกกิจกรรมแล้ว" : "เพิ่มกิจกรรมแล้ว");
      onDone();
    } else {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  // React 19 resets uncontrolled inputs after an action; re-seed them with what was submitted.
  const kept = state && !state.ok ? state.values : undefined;
  const formKey = kept ? JSON.stringify(kept) : "initial";

  return (
    <form key={formKey} action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="af-name">ชื่อกิจกรรม</Label>
        <Input id="af-name" name="name" defaultValue={kept?.name ?? activity?.name} required />
        <FieldError errors={fieldErrors?.name} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="af-start-date">วันที่เริ่ม</Label>
        <Input
          id="af-start-date"
          name="startDate"
          type="date"
          defaultValue={kept?.startDate ?? activity?.startDate}
          required
        />
        <FieldError errors={fieldErrors?.startDate} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="af-end-date">วันที่สิ้นสุด</Label>
        <Input
          id="af-end-date"
          name="endDate"
          type="date"
          defaultValue={kept?.endDate ?? activity?.endDate}
          required
        />
        <FieldError errors={fieldErrors?.endDate} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="af-start-time">เวลาเริ่ม</Label>
        <Input
          id="af-start-time"
          name="startTime"
          type="time"
          defaultValue={kept?.startTime ?? activity?.startTime.slice(0, 5)}
          required
        />
        <FieldError errors={fieldErrors?.startTime} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="af-end-time">เวลาสิ้นสุด</Label>
        <Input
          id="af-end-time"
          name="endTime"
          type="time"
          defaultValue={kept?.endTime ?? activity?.endTime.slice(0, 5)}
          required
        />
        <FieldError errors={fieldErrors?.endTime} />
      </div>
      <Button type="submit" disabled={pending}>
        บันทึก
      </Button>
    </form>
  );
}
