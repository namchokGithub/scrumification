"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { EllipsisIcon, PencilIcon, Trash2Icon, UserCheckIcon, UserXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { UserListItem } from "@/features/users/service";
import { deleteUserAction, setUserActiveAction, updateUserAction } from "./actions";
import { UserForm } from "./user-form";

export function UserRowActions({
  user,
  isSelf,
  teams,
}: {
  user: UserListItem;
  isSelf: boolean;
  teams: { id: number; name: string }[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(fn: () => ReturnType<typeof deleteUserAction>, success: string, done?: () => void) {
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
    <div>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`จัดการ ${user.username}`} disabled={pending} />}
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <PencilIcon />
            แก้ไข
          </DropdownMenuItem>
          {!isSelf && (
            <>
              <DropdownMenuItem
                onClick={() =>
                  run(
                    () => setUserActiveAction(user.id, !user.isActive),
                    user.isActive ? "ปิดใช้งานแล้ว" : "เปิดใช้งานแล้ว",
                  )
                }
              >
                {user.isActive ? <UserXIcon /> : <UserCheckIcon />}
                {user.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
                <Trash2Icon />
                ลบ
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>แก้ไขผู้ใช้</DialogTitle>
          </DialogHeader>
          <UserForm
            action={updateUserAction.bind(null, user.id)}
            teams={teams}
            user={user}
            lockRole={isSelf}
            onDone={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ลบผู้ใช้</DialogTitle>
            <DialogDescription>ต้องการลบ {user.name} ({user.username}) ใช่หรือไม่</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                run(() => deleteUserAction(user.id), "ลบผู้ใช้แล้ว", () => setDeleteOpen(false))
              }
            >
              ยืนยันการลบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
