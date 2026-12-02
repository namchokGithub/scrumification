"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { activeHref, type MenuItem } from "./menu";

/** Links with `aria-current="page"` on the best match for the current path. */
export function NavLinks({
  items,
  className,
  linkClassName,
  onNavigate,
  revealCurrent = false,
}: {
  items: MenuItem[];
  className?: string;
  linkClassName?: string;
  onNavigate?: () => void;
  /** Scroll the current link into view (for sideways-scrolling menus). */
  revealCurrent?: boolean;
}) {
  const current = activeHref(usePathname(), items.map((i) => i.href));
  const currentRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (revealCurrent) currentRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [revealCurrent, current]);
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            ref={item.href === current ? currentRef : undefined}
            aria-current={item.href === current ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "block rounded-md px-3 py-1.5 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:bg-primary/10 aria-[current=page]:font-medium aria-[current=page]:text-primary",
              linkClassName,
            )}
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
