"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { UsersIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { checkInManyAction } from "./actions";

/** "เช็กอินทั้งทีม": checks in the players not yet checked in, after a confirmation listing them. */
export function CheckInAllButton({
  activityId,
  activityName,
  teamId,
  players,
  date,
}: {
  activityId: number;
  activityName: string;
  teamId: number;
  players: { id: number; name: string }[];
  date: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      const r = await checkInManyAction(activityId, teamId, players.map((p) => p.id), date);
      if (r.ok) {
        toast.success(`เช็กอินแล้ว ${r.data.checkedIn} คน`);
        setOpen(false);
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <UsersIcon aria-hidden />
        เช็กอินทั้งทีม ({players.length})
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เช็กอินทั้งทีม</DialogTitle>
            <DialogDescription>
              เช็กอิน {players.length} คนที่ยังไม่ได้เช็กอินใน {activityName}
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-60 list-disc overflow-y-auto pl-5 text-sm">
            {players.map((p) => (
              <li key={p.id}>{p.name}</li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              ยกเลิก
            </Button>
            <Button onClick={confirm} disabled={pending}>
              ยืนยันเช็กอิน
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
