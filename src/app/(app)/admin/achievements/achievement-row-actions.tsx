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
import type { AchievementRow } from "@/features/achievements/service";
import { deleteAchievementAction, updateAchievementAction } from "./actions";
import { AchievementForm, type ActivityOption } from "./achievement-form";

export function AchievementRowActions({
  achievement,
  activities,
}: {
  achievement: AchievementRow;
  activities: ActivityOption[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const r = await deleteAchievementAction(achievement.id);
      if (r.ok) {
        toast.success("ลบ achievement แล้ว");
        setDeleteOpen(false);
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
        แก้ไข
      </Button>
      {!achievement.hasHistory && (
        <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
          ลบ
        </Button>
      )}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>แก้ไข achievement</DialogTitle>
          </DialogHeader>
          <AchievementForm
            action={updateAchievementAction.bind(null, achievement.id)}
            achievement={achievement}
            activities={activities}
            onDone={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ลบ achievement</DialogTitle>
            <DialogDescription>ต้องการลบ {achievement.name} ใช่หรือไม่</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="destructive" disabled={pending} onClick={remove}>
              ยืนยันการลบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
