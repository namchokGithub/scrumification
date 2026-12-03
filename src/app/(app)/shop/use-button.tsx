"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { requestItemUseAction } from "./actions";
import { useShopBusy } from "./shop-busy";

export function UseButton({ teamId, shopItemId }: { teamId: number; shopItemId: number }) {
  const [pending, startTransition] = useTransition();
  const busy = useShopBusy(pending);
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={() =>
        startTransition(async () => {
          const r = await requestItemUseAction(teamId, shopItemId);
          if (r.ok) toast.success("ส่งคำขอใช้แล้ว");
          else toast.error(r.error);
        })
      }
    >
      ขอใช้
    </Button>
  );
}
