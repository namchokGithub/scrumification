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
import type { ShopItemRow } from "@/features/shop/items-service";
import type { ActionResult } from "@/lib/action-result";
import { deleteShopItemAction, setShopItemActiveAction, updateShopItemAction } from "./actions";
import { ItemForm } from "./item-form";

export function ItemRowActions({ item }: { item: ShopItemRow }) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<ActionResult>, success: string, done?: () => void) {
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
            () => setShopItemActiveAction(item.id, !item.isActive),
            item.isActive ? "ปิดใช้งานแล้ว" : "เปิดใช้งานแล้ว",
          )
        }
      >
        {item.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน"}
      </Button>
      <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
        ลบ
      </Button>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>แก้ไขไอเทม</DialogTitle>
          </DialogHeader>
          <ItemForm action={updateShopItemAction.bind(null, item.id)} item={item} onDone={() => setEditOpen(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ลบไอเทม</DialogTitle>
            <DialogDescription>ต้องการลบ {item.name} ใช่หรือไม่</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => deleteShopItemAction(item.id), "ลบไอเทมแล้ว", () => setDeleteOpen(false))}
            >
              ยืนยันการลบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
