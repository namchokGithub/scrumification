"use client";

import { useState, useTransition } from "react";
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
import { decideItemUseAction } from "./actions";

export function DecisionButtons({ id, label }: { id: number; label: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();

  function decide(decision: "approved" | "rejected") {
    startTransition(async () => {
      const r = await decideItemUseAction(id, decision, decision === "rejected" ? reason : null);
      if (r.ok) {
        toast.success(decision === "approved" ? "อนุมัติแล้ว" : "ปฏิเสธแล้ว");
        setOpen(false);
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <div className="flex gap-2">
      <Button size="sm" disabled={pending} onClick={() => decide("approved")}>
        อนุมัติ
      </Button>
      <Button size="sm" variant="destructive" disabled={pending} onClick={() => setOpen(true)}>
        ปฏิเสธ
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ปฏิเสธคำขอ</DialogTitle>
            <DialogDescription>{label}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`reason-${id}`}>เหตุผล (ไม่บังคับ)</Label>
            <Input id={`reason-${id}`} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="destructive" disabled={pending} onClick={() => decide("rejected")}>
              ยืนยันการปฏิเสธ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
