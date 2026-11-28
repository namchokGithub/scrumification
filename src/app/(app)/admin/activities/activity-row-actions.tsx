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
import type { ActivityRow } from "@/features/activities/service";
import {
  deleteActivityAction,
  setActivityActiveAction,
  updateActivityAction,
} from "./actions";
import { ActivityForm } from "./activity-form";

export function ActivityRowActions({ activity }: { activity: ActivityRow }) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(
    fn: () => ReturnType<typeof deleteActivityAction>,
    success: string,
    done?: () => void,
  ) {
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(success);
        done?.();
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
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          run(
            () => setActivityActiveAction(activity.id, !activity.isActive),
            activity.isActive ? "ปิดใช้งานแล้ว" : "เปิดใช้งานแล้ว",
          )
        }
      >
        {activity.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน"}
      </Button>
      <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
        ลบ
      </Button>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>แก้ไขกิจกรรม</DialogTitle>
          </DialogHeader>
          <ActivityForm
            action={updateActivityAction.bind(null, activity.id)}
            activity={activity}
            onDone={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ลบกิจกรรม</DialogTitle>
            <DialogDescription>ต้องการลบ {activity.name} ใช่หรือไม่</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                run(
                  () => deleteActivityAction(activity.id),
                  "ลบกิจกรรมแล้ว",
                  () => setDeleteOpen(false),
                )
              }
            >
              ยืนยันการลบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
