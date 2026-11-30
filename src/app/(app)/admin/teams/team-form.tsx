"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Team } from "@/features/teams/queries";
import { selectClass } from "../achievements/achievement-form";
import { updateTeamAction } from "./actions";

export function EditTeamButton({ team, images }: { team: Team; images: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        แก้ไข
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>แก้ไขทีม</DialogTitle>
          </DialogHeader>
          {open && <TeamForm team={team} images={images} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TeamForm({ team, images, onDone }: { team: Team; images: string[]; onDone: () => void }) {
  const [state, formAction, pending] = useActionState(updateTeamAction.bind(null, team.id), null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success("บันทึกทีมแล้ว");
      onDone();
    } else {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const kept = state && !state.ok ? state.values : undefined;
  return (
    <form key={kept ? JSON.stringify(kept) : "initial"} action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="tf-name">ชื่อทีม</Label>
        <Input id="tf-name" name="name" defaultValue={kept?.name ?? team.name} required />
        {errors?.name && <p className="text-sm text-destructive">{errors.name[0]}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="tf-color">สี</Label>
        <Input id="tf-color" name="color" type="color" className="h-10 w-20 p-1" defaultValue={kept?.color ?? team.color} />
        {errors?.color && <p className="text-sm text-destructive">{errors.color[0]}</p>}
      </div>
      <ImagePicker images={images} initial={kept?.imagePath ?? team.imagePath} error={errors?.imagePath?.[0]} />
      <Button type="submit" disabled={pending}>
        บันทึก
      </Button>
    </form>
  );
}

function ImagePicker({ images, initial, error }: { images: string[]; initial: string; error?: string }) {
  const [image, setImage] = useState(initial);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="tf-image">รูปทีม</Label>
      <div className="flex items-center gap-3">
        <select id="tf-image" name="imagePath" className={selectClass} value={image} onChange={(e) => setImage(e.target.value)}>
          {images.map((src, n) => (
            <option key={src} value={src}>
              รูปที่ {n}
            </option>
          ))}
        </select>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" className="size-12 object-contain" />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
