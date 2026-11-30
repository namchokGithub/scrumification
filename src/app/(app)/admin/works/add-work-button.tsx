"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createWorkAction } from "./actions";
import { WorkForm } from "./work-form";

export function AddWorkButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>เพิ่มงาน</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิ่มงาน</DialogTitle>
          </DialogHeader>
          {open && <WorkForm action={createWorkAction} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
