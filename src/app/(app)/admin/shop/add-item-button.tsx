"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createShopItemAction } from "./actions";
import { ItemForm } from "./item-form";

export function AddItemButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>เพิ่มไอเทม</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิ่มไอเทม</DialogTitle>
          </DialogHeader>
          <ItemForm action={createShopItemAction} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
