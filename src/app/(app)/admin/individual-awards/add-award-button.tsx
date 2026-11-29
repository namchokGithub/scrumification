"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createIndividualAwardAction } from "./actions";
import { AwardForm } from "./award-form";

export function AddAwardButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>เพิ่มรางวัล</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิ่มรางวัล</DialogTitle>
          </DialogHeader>
          <AwardForm action={createIndividualAwardAction} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
