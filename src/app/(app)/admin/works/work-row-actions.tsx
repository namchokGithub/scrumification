"use client";

import { useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { WorkRow } from "@/features/works/service";
import { deleteWorkAction, updateWorkAction } from "./actions";
import { WorkForm } from "./work-form";

export function WorkRowActions({ work }: { work: WorkRow }) {
  const [editOpen, setEditOpen] = useState(false);
  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
        แก้ไข
      </Button>
      <ConfirmButton
        label="ลบ"
        title="ลบงาน"
        description={`ต้องการลบ ${work.name} ใช่หรือไม่`}
        confirmLabel="ยืนยันการลบ"
        success="ลบงานแล้ว"
        run={() => deleteWorkAction(work.id)}
      />
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>แก้ไขงาน</DialogTitle>
          </DialogHeader>
          {editOpen && (
            <WorkForm action={updateWorkAction.bind(null, work.id)} name={work.name} onDone={() => setEditOpen(false)} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
