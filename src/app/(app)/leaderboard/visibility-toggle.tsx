"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setLeaderboardVisibleAction } from "./actions";

export function VisibilityToggle({ visible }: { visible: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm">
      <span>{visible ? "แสดงให้ทุกคนเห็นอยู่" : "ซ่อนอยู่ เห็นเฉพาะ admin"}</span>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await setLeaderboardVisibleAction(!visible);
            if (r.ok) toast.success(visible ? "ซ่อน Leaderboard แล้ว" : "เปิด Leaderboard แล้ว");
            else toast.error(r.error);
          })
        }
      >
        {visible ? "ซ่อน Leaderboard" : "แสดง Leaderboard"}
      </Button>
    </div>
  );
}
