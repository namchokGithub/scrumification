"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";

export type FormAchievement = {
  name: string;
  detail: string | null;
  points: number;
  kind: "activity" | "special";
  activityId: number | null;
  hasHistory?: boolean;
};
export type ActivityOption = { id: number; name: string };

type FormAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

export const selectClass =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm disabled:opacity-50";

function FieldError({ errors }: { errors?: string[] }) {
  return errors?.length ? <p className="text-sm text-destructive">{errors[0]}</p> : null;
}

export function AchievementForm({
  action,
  achievement,
  activities,
  onDone,
}: {
  action: FormAction;
  achievement?: FormAchievement;
  activities: ActivityOption[];
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(achievement ? "บันทึก achievement แล้ว" : "เพิ่ม achievement แล้ว");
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
        <Label htmlFor="achf-name">ชื่อ achievement</Label>
        <Input id="achf-name" name="name" defaultValue={kept?.name ?? achievement?.name} required />
        <FieldError errors={fieldErrors?.name} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="achf-detail">รายละเอียด</Label>
        <Input
          id="achf-detail"
          name="detail"
          defaultValue={kept?.detail ?? achievement?.detail ?? ""}
        />
        <FieldError errors={fieldErrors?.detail} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="achf-points">แต้ม</Label>
        <Input
          id="achf-points"
          name="points"
          type="number"
          min={1}
          max={100000}
          defaultValue={kept?.points ?? achievement?.points}
          required
        />
        {achievement?.hasHistory && (
          <p className="text-xs text-muted-foreground">การแก้แต้มมีผลกับรายการใหม่เท่านั้น</p>
        )}
        <FieldError errors={fieldErrors?.points} />
      </div>
      <KindAndActivity
        locked={achievement?.hasHistory === true}
        initialKind={(kept?.kind ?? achievement?.kind ?? "activity") as "activity" | "special"}
        initialActivityId={kept?.activityId ?? achievement?.activityId?.toString() ?? ""}
        activities={activities}
        errors={fieldErrors}
      />
      <Button type="submit" disabled={pending}>
        บันทึก
      </Button>
    </form>
  );
}

/** Remounts with the form (keyed), so its kind state starts from the latest submitted value. */
function KindAndActivity({
  locked,
  initialKind,
  initialActivityId,
  activities,
  errors,
}: {
  /** Has point history: kind/activity can't change, so the selects are read-only (values sent as hidden inputs). */
  locked: boolean;
  initialKind: "activity" | "special";
  initialActivityId: string;
  activities: ActivityOption[];
  errors?: Record<string, string[]>;
}) {
  const [kind, setKind] = useState(initialKind);
  return (
    <>
      {locked && (
        <>
          <input type="hidden" name="kind" value={initialKind} />
          <input type="hidden" name="activityId" value={initialActivityId} />
          <p className="text-xs text-muted-foreground">เปลี่ยนประเภทหรือกิจกรรมไม่ได้ เพราะมีประวัติแต้มแล้ว</p>
        </>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor="achf-kind">ประเภท</Label>
        <select
          id="achf-kind"
          name={locked ? undefined : "kind"}
          disabled={locked}
          className={selectClass}
          value={kind}
          onChange={(e) => setKind(e.target.value as "activity" | "special")}
        >
          <option value="activity">กิจกรรม</option>
          <option value="special">รางวัลพิเศษ</option>
        </select>
        <FieldError errors={errors?.kind} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="achf-activity">กิจกรรม</Label>
        <select
          id="achf-activity"
          name={locked ? undefined : "activityId"}
          className={selectClass}
          disabled={locked || kind === "special"}
          defaultValue={initialActivityId}
        >
          <option value="">– เลือกกิจกรรม –</option>
          {activities.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <FieldError errors={errors?.activityId} />
      </div>
    </>
  );
}
