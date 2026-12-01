"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FILE_TOO_LARGE, MAX_IMPORT_BYTES } from "@/features/users/csv-limits";
import { importUsersCsvAction } from "./actions";

export function ImportCsvButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        นำเข้า CSV
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>นำเข้าผู้ใช้จาก CSV</DialogTitle>
            <DialogDescription>
              คอลัมน์: name, username, password, code, team (code และ team ไม่บังคับ) ผู้ใช้ทุกคนเป็นผู้เล่น
              ถ้ามีแถวไหนผิด จะไม่บันทึกเลยสักแถว
            </DialogDescription>
          </DialogHeader>
          {open && <ImportForm onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ImportForm({ onDone }: { onDone: () => void }) {
  const [state, formAction, pending] = useActionState(importUsersCsvAction, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(`นำเข้าผู้ใช้ ${state.data.created} คนแล้ว`);
      onDone();
    } else {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const rowErrors = state && !state.ok ? state.fieldErrors?.csv : undefined;
  // Checked here because files over Next's 1 MB action body limit never reach the server action.
  const [tooLarge, setTooLarge] = useState(false);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="csv-file">ไฟล์ CSV</Label>
        <Input
          id="csv-file"
          name="file"
          type="file"
          accept=".csv,text/csv"
          required
          onChange={(e) => setTooLarge((e.target.files?.[0]?.size ?? 0) > MAX_IMPORT_BYTES)}
        />
        {tooLarge && <p className="text-sm text-destructive">{FILE_TOO_LARGE}</p>}
      </div>
      {rowErrors && (
        <ul aria-label="ข้อผิดพลาด" className="max-h-48 list-disc overflow-auto pl-5 text-sm text-destructive">
          {rowErrors.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <Button type="submit" disabled={pending || tooLarge}>
        นำเข้า
      </Button>
    </form>
  );
}
