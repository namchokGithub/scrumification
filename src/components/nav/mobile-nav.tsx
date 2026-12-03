"use client";

import { MenuIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { MenuGroup, MenuItem } from "./menu";
import { NavLinks } from "./nav-links";

/** Phone menu: main links, admin groups (if any) and the account footer in a side sheet. */
export function MobileNav({
  items,
  adminGroups,
  footer,
}: {
  items: MenuItem[];
  adminGroups: MenuGroup[];
  footer: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="เปิดเมนู" className="lg:hidden" />}>
        <MenuIcon />
      </SheetTrigger>
      <SheetContent side="left" className="gap-0 overflow-y-auto">
        <SheetHeader>
          <SheetTitle>เมนู</SheetTitle>
        </SheetHeader>
        <nav aria-label="เมนูในมือถือ" className="flex flex-col gap-4 px-2 pb-4">
          {/* The admin groups below replace the single "จัดการ" link. */}
          <NavLinks
            items={adminGroups.length > 0 ? items.filter((i) => i.href !== "/admin") : items}
            className="flex flex-col gap-0.5"
            onNavigate={close}
          />
          {adminGroups.map((g) => (
            <div key={g.label} className="flex flex-col gap-1">
              <p className="px-3 text-xs font-medium text-muted-foreground">จัดการ · {g.label}</p>
              <NavLinks items={g.items} className="flex flex-col gap-0.5" onNavigate={close} />
            </div>
          ))}
        </nav>
        <div className="mt-auto border-t p-4">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}
