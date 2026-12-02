"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buyItemAction } from "./actions";
import { useShopBusy } from "./shop-busy";

export function BuyForm({
  teamId,
  item,
  disabled,
}: {
  teamId: number;
  item: { id: number; name: string; price: number };
  disabled: boolean;
}) {
  const [state, formAction, pending] = useActionState(buyItemAction.bind(null, teamId, item.id), null);
  // Controlled so a failed purchase keeps what the player typed.
  const [quantity, setQuantity] = useState("1");
  const [confirming, setConfirming] = useState(false);
  const busy = useShopBusy(pending);
  // A successful purchase starts the next one from 1 (adjusted during render, not in an effect).
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.ok) setQuantity("1");
  }
  const formRef = useRef<HTMLFormElement>(null);
  // Set only by the dialog's confirm button, so Enter in the quantity field can't skip confirmation.
  const confirmedRef = useRef(false);
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(`ซื้อ ${item.name} แล้ว`);
    else toast.error(state.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const quantityError = state && !state.ok ? state.fieldErrors?.quantity?.[0] : undefined;
  const count = Number(quantity) || 0;

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={(e) => {
        if (confirmedRef.current) {
          confirmedRef.current = false;
          return;
        }
        e.preventDefault();
        if (formRef.current?.reportValidity()) setConfirming(true);
      }}
      className="flex flex-col gap-1"
    >
      <div className="flex items-end gap-2">
        <div className="flex w-20 flex-col gap-1">
          <Label htmlFor={`qty-${item.id}`} className="text-xs">
            จำนวน
          </Label>
          <Input
            id={`qty-${item.id}`}
            name="quantity"
            type="number"
            min={1}
            max={100}
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            aria-invalid={quantityError ? true : undefined}
            aria-describedby={quantityError ? `qty-${item.id}-error` : undefined}
          />
        </div>
        <Button
          type="button"
          disabled={disabled || busy}
          onClick={() => {
            if (formRef.current?.reportValidity()) setConfirming(true);
          }}
        >
          ซื้อ
        </Button>
      </div>
      {quantityError && (
        <p id={`qty-${item.id}-error`} className="text-sm text-destructive">
          {quantityError}
        </p>
      )}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ยืนยันการซื้อ</DialogTitle>
            <DialogDescription>
              ซื้อ {item.name} {count} ชิ้น รวม {(count * item.price).toLocaleString("en-US")} แต้ม?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              disabled={busy}
              onClick={() => {
                setConfirming(false);
                confirmedRef.current = true;
                formRef.current?.requestSubmit();
              }}
            >
              ยืนยันการซื้อ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
