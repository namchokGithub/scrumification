"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createActivityAction } from "./actions";
import { ActivityForm } from "./activity-form";

export function AddActivityButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>เพิ่มกิจกรรม</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิ่มกิจกรรม</DialogTitle>
          </DialogHeader>
          <ActivityForm action={createActivityAction} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
