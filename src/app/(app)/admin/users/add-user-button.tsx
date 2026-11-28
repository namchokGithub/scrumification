"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createUserAction } from "./actions";
import { UserForm } from "./user-form";

export function AddUserButton({ teams }: { teams: { id: number; name: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>เพิ่มผู้ใช้</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิ่มผู้ใช้</DialogTitle>
          </DialogHeader>
          <UserForm action={createUserAction} teams={teams} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
