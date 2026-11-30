"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { IndividualAwardRow } from "@/features/individual-awards/service";
import { deleteIndividualAwardAction, updateIndividualAwardAction } from "./actions";
import { AwardForm } from "./award-form";
import { ConfirmButton } from "@/components/confirm-button";

export function AwardRowActions({ award }: { award: IndividualAwardRow }) {
  const [editOpen, setEditOpen] = useState(false);
  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
        แก้ไข
      </Button>
      <ConfirmButton
        label="ลบ"
        title="ลบรางวัล"
        description={`ต้องการลบ ${award.name} ใช่หรือไม่`}
        confirmLabel="ยืนยันการลบ"
        success="ลบรางวัลแล้ว"
        run={() => deleteIndividualAwardAction(award.id)}
      />
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>แก้ไขรางวัล</DialogTitle>
          </DialogHeader>
          <AwardForm
            action={updateIndividualAwardAction.bind(null, award.id)}
            award={award}
            onDone={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
