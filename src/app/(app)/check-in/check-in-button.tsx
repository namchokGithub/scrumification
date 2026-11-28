"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { toggleCheckInAction } from "./actions";

export function CheckInButton({
  activityId,
  userId,
  date,
  checkedIn,
}: {
  activityId: number;
  userId: number;
  date: string | null;
  checkedIn: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    startTransition(async () => {
      const r = await toggleCheckInAction(activityId, userId, date, checkedIn ? "cancel" : "check_in");
      if (r.ok) {
        toast.success(r.data.status === "checked_in" ? "เช็กอินแล้ว" : "ยกเลิกเช็กอินแล้ว");
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <Button
      variant={checkedIn ? "outline" : "default"}
      size="sm"
      disabled={pending}
      onClick={onClick}
    >
      {checkedIn ? "ยกเลิก" : "เช็กอิน"}
    </Button>
  );
}
