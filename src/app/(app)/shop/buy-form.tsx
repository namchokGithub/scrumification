"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buyItemAction } from "./actions";

export function BuyForm({
  teamId,
  item,
  disabled,
}: {
  teamId: number;
  item: { id: number; name: string };
  disabled: boolean;
}) {
  const [state, formAction, pending] = useActionState(buyItemAction.bind(null, teamId, item.id), null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(`ซื้อ ${item.name} แล้ว`);
    else toast.error(state.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form action={formAction} className="flex items-end gap-2">
      <div className="flex w-20 flex-col gap-1">
        <Label htmlFor={`qty-${item.id}`} className="text-xs">
          จำนวน
        </Label>
        <Input id={`qty-${item.id}`} name="quantity" type="number" min={1} max={100} defaultValue={1} required />
      </div>
      <Button type="submit" disabled={disabled || pending}>
        ซื้อ
      </Button>
    </form>
  );
}
