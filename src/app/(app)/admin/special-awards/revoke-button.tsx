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
import { revokeSpecialAction } from "./actions";

export function RevokeButton({ id, label }: { id: number; label: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function revoke() {
    startTransition(async () => {
      const r = await revokeSpecialAction(id);
      if (r.ok) {
        toast.success("เพิกถอนรางวัลแล้ว");
        setOpen(false);
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <>
      <Button variant="destructive" size="sm" onClick={() => setOpen(true)}>
        เพิกถอน
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิกถอนรางวัล</DialogTitle>
            <DialogDescription>ต้องการเพิกถอน {label} ใช่หรือไม่</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="destructive" disabled={pending} onClick={revoke}>
              ยืนยันการเพิกถอน
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
