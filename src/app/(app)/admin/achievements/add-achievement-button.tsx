"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createAchievementAction } from "./actions";
import { AchievementForm, type ActivityOption } from "./achievement-form";

export function AddAchievementButton({ activities }: { activities: ActivityOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>เพิ่ม achievement</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิ่ม achievement</DialogTitle>
          </DialogHeader>
          <AchievementForm
            action={createAchievementAction}
            activities={activities}
            onDone={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
